const RD_STATION_API_BASE_URL = "https://api.tallos.com.br/v2";
const RD_STATION_TOKEN_FALLBACK = "";
const LEGACY_CONTACT_CACHE_KEY = "contactsExistsCache";
const BLOCKED_TEMPLATES_URL = "https://raw.githubusercontent.com/gawadvogados/lista-templates/refs/heads/main/lista.json";
const BLOCKED_TEMPLATES_CACHE_KEY = "blockedTemplatesCache";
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

// Remove o cache antigo de contatos (descontinuado: sempre consultamos a API)
chrome.storage.local.remove(LEGACY_CONTACT_CACHE_KEY);
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.remove(LEGACY_CONTACT_CACHE_KEY);
});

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

function normalizarListaTemplatesBloqueados(payload) {
  const listaBruta = Array.isArray(payload?.bloquear)
    ? payload.bloquear
    : Array.isArray(payload)
      ? payload
      : null;

  if (!listaBruta) {
    throw new Error("Formato invalido para lista de templates bloqueados");
  }

  return [...new Set(listaBruta.map((nome) => String(nome || "").trim()).filter(Boolean))];
}

async function obterTemplatesBloqueadosCache() {
  try {
    const storageData = await chrome.storage.local.get(BLOCKED_TEMPLATES_CACHE_KEY);
    const cached = storageData[BLOCKED_TEMPLATES_CACHE_KEY];
    return Array.isArray(cached) ? cached : [];
  } catch (error) {
    console.warn("[CPJ WhatsApp] Erro ao ler cache de templates bloqueados:", error);
    return [];
  }
}

async function obterTemplatesBloqueados() {
  try {
    const response = await fetch(BLOCKED_TEMPLATES_URL, {
      method: "GET",
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const payload = await response.json();
    const lista = normalizarListaTemplatesBloqueados(payload);

    await chrome.storage.local.set({ [BLOCKED_TEMPLATES_CACHE_KEY]: lista });
    return lista;
  } catch (error) {
    console.warn("[CPJ WhatsApp] Falha ao buscar templates bloqueados no GitHub, usando cache:", error);
    return obterTemplatesBloqueadosCache();
  }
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

function obterContatoDaResposta(payload) {
  if (payload?.data && typeof payload.data === "object") return payload.data;
  if (payload?.contact && typeof payload.contact === "object") return payload.contact;
  if (payload && typeof payload === "object") return payload;
  return null;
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

  return {
    exists,
    fullName: contatoApi?.full_name || fullName,
    nomeRd: contatoApi?.full_name || contatoApi?.name || contatoApi?.nome || null,
    contactId: contatoApi?._id || contatoApi?.id || null,
    matchedPhone: exists ? ultimaConsulta.telefoneConsulta : null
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

  return {
    exists: true,
    fullName: contatoApi?.full_name || fullName,
    nomeRd: contatoApi?.full_name || fullName,
    contactId: contatoApi?._id || contatoApi?.id || null,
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
    Promise.all([listarTemplates(), obterTemplatesBloqueados()])
      .then(([templates, templatesBloqueados]) => {
        sendResponse({ sucesso: true, templates, templatesBloqueados });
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
      .catch((err) => {
        throw new Error(`Nao foi possivel confirmar o cadastro do contato: ${err.message}`);
      })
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
