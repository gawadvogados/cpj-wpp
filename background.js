const RD_STATION_API_BASE_URL = "https://api.tallos.com.br/v2";
const RD_STATION_TOKEN_FALLBACK = "";
const CONTACT_EXISTS_CACHE_KEY = "contactsExistsCache";
const CONTACT_EXISTS_CACHE_TTL_MS = 48 * 60 * 60 * 1000;
const CONTACT_EXISTS_CACHE_VERSION = 3;
const DEFAULT_CONTACT_INTEGRATION = "integration-1";
const DEFAULT_OPERATOR_ID = "6a70fe264d660339c5d1624f";

async function getStoredToken() {
  const storageData = await chrome.storage.local.get("rdStationToken");
  if (storageData.rdStationToken) return storageData.rdStationToken;

  let envResponse;
  try {
    envResponse = await fetch(chrome.runtime.getURL(".env"));
  } catch (error) {
    return RD_STATION_TOKEN_FALLBACK;
  }

  if (!envResponse.ok) return RD_STATION_TOKEN_FALLBACK;

  const envText = await envResponse.text();
  const tokenLine = envText
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.startsWith("token="));

  return tokenLine ? tokenLine.slice("token=".length).trim() : RD_STATION_TOKEN_FALLBACK;
}

async function getHeaders() {
  const token = await getStoredToken();

  if (!token) {
    throw new Error("Token JWT do RD Station Conversas nao configurado");
  }

  return {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${token}`
  };
}

async function parseApiError(response, fallbackMessage) {
  try {
    const errorData = await response.json();
    return errorData.message || errorData.error || fallbackMessage;
  } catch (error) {
    return fallbackMessage;
  }
}

async function listarTemplates() {
  const response = await fetch(`${RD_STATION_API_BASE_URL}/template/all`, {
    method: "GET",
    headers: await getHeaders()
  });

  if (!response.ok) {
    const erro = await parseApiError(response, "Erro ao listar templates");
    throw new Error(erro);
  }

  return response.json();
}

function interpretarContatoExiste(payload) {
  if (typeof payload === "boolean") return payload;
  if (typeof payload === "string") return payload.toLowerCase() === "true";
  if (typeof payload?.message === "string" && payload.message.toLowerCase().includes("already exists")) return true;
  if (typeof payload?.exists === "boolean") return payload.exists;
  if (typeof payload?.exists === "string") return payload.exists.toLowerCase() === "true";
  if (typeof payload?.exist === "boolean") return payload.exist;
  if (typeof payload?.exist === "string") return payload.exist.toLowerCase() === "true";
  if (typeof payload?.data === "boolean") return payload.data;
  if (typeof payload?.data === "string") return payload.data.toLowerCase() === "true";
  if (typeof payload?.data?.exists === "boolean") return payload.data.exists;
  if (typeof payload?.data?.exists === "string") return payload.data.exists.toLowerCase() === "true";
  if (typeof payload?.data?.exist === "boolean") return payload.data.exist;
  if (typeof payload?.data?.exist === "string") return payload.data.exist.toLowerCase() === "true";
  if (typeof payload?.success === "boolean") return payload.success;
  return Boolean(
    payload?.contact ||
    payload?.data?.contact ||
    payload?.id ||
    payload?._id ||
    payload?.data?.id ||
    payload?.data?._id ||
    payload?.data?.cel_phone
  );
}

function contatoNaoEncontrado(payload) {
  const mensagem = String(payload?.error || payload?.message || "").toLowerCase();
  return mensagem.includes("customer not found") || mensagem.includes("contact not found");
}

function gerarVariacoesTelefoneBrasil(celPhone) {
  const digitos = String(celPhone || "").replace(/\D/g, "");
  const variacoes = [digitos];

  if (digitos.startsWith("55")) {
    const ddd = digitos.slice(2, 4);
    const numero = digitos.slice(4);

    if (numero.length === 9 && numero.startsWith("9")) {
      variacoes.push(`55${ddd}${numero.slice(1)}`);
    }

    if (numero.length === 8 && /^[2-9]/.test(numero)) {
      variacoes.push(`55${ddd}9${numero}`);
    }
  }

  return [...new Set(variacoes)];
}

async function obterCacheContatos() {
  const storageData = await chrome.storage.local.get(CONTACT_EXISTS_CACHE_KEY);
  return storageData[CONTACT_EXISTS_CACHE_KEY] || {};
}

function cacheValido(cacheItem) {
  return Boolean(
    cacheItem?.version === CONTACT_EXISTS_CACHE_VERSION &&
    cacheItem?.checkedAt &&
    Date.now() - cacheItem.checkedAt < CONTACT_EXISTS_CACHE_TTL_MS
  );
}

function obterContatoDaResposta(payload) {
  if (payload?.data && typeof payload.data === "object") return payload.data;
  if (payload?.contact && typeof payload.contact === "object") return payload.contact;
  if (payload && typeof payload === "object") return payload;
  return null;
}

async function salvarContatoNoCache(celPhone, exists, fullName, apiContact = null) {
  const cache = await obterCacheContatos();

  cache[celPhone] = {
    version: CONTACT_EXISTS_CACHE_VERSION,
    exists,
    fullName: apiContact?.full_name || fullName,
    contactId: apiContact?._id || apiContact?.id || null,
    checkedAt: Date.now()
  };

  await chrome.storage.local.set({ [CONTACT_EXISTS_CACHE_KEY]: cache });
  return cache[celPhone];
}

async function consultarContatoExiste(celPhone) {
  const response = await fetch(`${RD_STATION_API_BASE_URL}/contacts/${encodeURIComponent(celPhone)}/exists`, {
    method: "GET",
    headers: await getHeaders()
  });

  const payload = await response.json().catch(() => null);

  if (response.status === 404 || contatoNaoEncontrado(payload)) {
    return {
      exists: false,
      payload
    };
  }

  if (!response.ok) {
    const erro = payload?.message || payload?.error || "Erro ao verificar contato";
    throw new Error(erro);
  }

  return {
    exists: interpretarContatoExiste(payload),
    payload
  };
}

async function verificarContatoExiste(celPhone, fullName) {
  const cache = await obterCacheContatos();
  const cacheItem = cache[celPhone];

  if (cacheValido(cacheItem)) {
    return {
      exists: cacheItem.exists,
      fullName: cacheItem.fullName,
      contactId: cacheItem.contactId || null,
      checkedAt: cacheItem.checkedAt,
      fromCache: true
    };
  }

  const telefonesParaConsultar = gerarVariacoesTelefoneBrasil(celPhone);
  let ultimaConsulta = null;

  for (const telefoneConsulta of telefonesParaConsultar) {
    const consulta = await consultarContatoExiste(telefoneConsulta);
    ultimaConsulta = {
      ...consulta,
      telefoneConsulta
    };

    if (consulta.exists) break;
  }

  const exists = Boolean(ultimaConsulta?.exists);
  const contatoApi = exists ? obterContatoDaResposta(ultimaConsulta.payload) : null;
  const contatoCache = await salvarContatoNoCache(celPhone, exists, fullName, contatoApi);

  return {
    ...contatoCache,
    matchedPhone: exists ? ultimaConsulta.telefoneConsulta : null,
    fromCache: false
  };
}

async function criarContatoWhatsappBusiness(celPhone, fullName) {
  const response = await fetch(`${RD_STATION_API_BASE_URL}/contacts/whatsapp-business-by-brokers`, {
    method: "POST",
    headers: await getHeaders(),
    body: JSON.stringify({
      cel_phone: celPhone,
      full_name: fullName,
      integration: DEFAULT_CONTACT_INTEGRATION
    })
  });

  if (!response.ok) {
    const erro = await parseApiError(response, "Erro ao criar contato");
    throw new Error(erro);
  }

  const payload = await response.json().catch(() => null);
  const contatoApi = obterContatoDaResposta(payload);
  const contatoCache = await salvarContatoNoCache(celPhone, true, fullName, contatoApi);

  return {
    ...contatoCache,
    response: payload
  };
}

function normalizarVariaveisTemplate(variables) {
  if (!Array.isArray(variables)) return [];
  return variables.map((variable) => String(variable ?? ""));
}

async function enviarMensagemTemplate(telefone, templateId, variables = []) {
  const operatorId = String(DEFAULT_OPERATOR_ID || "").trim();

  if (!operatorId) {
    throw new Error("Operator ID nao configurado");
  }

  const response = await fetch("https://api.tallos.com.br/v3/messages/template/send", {
    method: "POST",
    headers: await getHeaders(),
    body: JSON.stringify({
      recipient_number: telefone,
      template_message_id: templateId,
      sent_by: "operator",
      operator_id: operatorId,
      variables: normalizarVariaveisTemplate(variables)
    })
  });

  if (!response.ok) {
    const erro = await parseApiError(response, "Erro no envio");
    throw new Error(erro);
  }
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "LISTAR_TEMPLATES_API") {
    listarTemplates()
      .then((templates) => {
        sendResponse({ sucesso: true, templates });
      })
      .catch((err) => {
        sendResponse({ sucesso: false, erro: err.message });
      });

    return true;
  }

  if (request.action === "VERIFICAR_CONTATO_API") {
    const { telefone, nome } = request.payload;

    verificarContatoExiste(telefone, nome)
      .then((contato) => {
        sendResponse({ sucesso: true, contato });
      })
      .catch((err) => {
        sendResponse({ sucesso: false, erro: err.message });
      });

    return true;
  }

  if (request.action === "CRIAR_CONTATO_API") {
    const { telefone, nome } = request.payload;

    criarContatoWhatsappBusiness(telefone, nome)
      .then((contato) => {
        sendResponse({ sucesso: true, contato });
      })
      .catch((err) => {
        sendResponse({ sucesso: false, erro: err.message });
      });

    return true;
  }

  if (request.action === "ENVIAR_MENSAGEM_API") {
    const { telefone, templateId, variables } = request.payload;

    verificarContatoExiste(telefone)
      .then((resultado) => {
        if (!resultado?.exists) {
          throw new Error("Envio bloqueado: contato nao cadastrado no sistema.");
        }
        return enviarMensagemTemplate(telefone, templateId, variables);
      })
      .then(() => {
        sendResponse({ sucesso: true });
      })
      .catch((err) => {
        sendResponse({ sucesso: false, erro: err.message });
      });

    return true;
  }
});
