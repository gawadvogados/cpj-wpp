// ==UserScript==
// @name         CPJ WhatsApp
// @namespace    https://github.com/gawadvogados/cpj-wpp
// @version      1.2.0
// @description  Adiciona integração de WhatsApp (RD Station Conversas / Tallos) e preenchimento automático de templates de acordo no CPJ-Cobrança.
// @author       GAW Advogados
// @match        https://app.leviatan.com.br/*
// @run-at       document-idle
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addStyle
// @grant        GM_registerMenuCommand
// @connect      api.tallos.com.br
// @connect      raw.githubusercontent.com
// @updateURL    https://raw.githubusercontent.com/gawadvogados/cpj-wpp/main/cpj-wpp.user.js
// @downloadURL  https://raw.githubusercontent.com/gawadvogados/cpj-wpp/main/cpj-wpp.user.js
// ==/UserScript==

(function () {
  "use strict";

  console.log("[CPJ WhatsApp - Tampermonkey] Script executando no frame:", window.location.href);

  // ==========================================================================
  // CONFIGURAÇÕES E CONSTANTES
  // ==========================================================================

  const RD_STATION_API_BASE_URL = "https://api.tallos.com.br/v2";
  const BLOCKED_TEMPLATES_URL = "https://raw.githubusercontent.com/gawadvogados/lista-templates/refs/heads/main/lista.json";
  const BLOCKED_TEMPLATES_CACHE_KEY = "blockedTemplatesCache";
  const STORAGE_TOKEN_KEY = "rdStationToken";
  const STORAGE_OPERATOR_ID_KEY = "rdStationOperatorId";
  const DEFAULT_CONTACT_INTEGRATION = "integration-1";
  const DEFAULT_OPERATOR_ID = "6a70fe264d660339c5d1624f";

  const WHATSAPP_ICON_DATA_URI =
    "data:image/png;base64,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";

  // ==========================================================================
  // ESTILOS CSS
  // ==========================================================================

  GM_addStyle(`
    .btn-cpj-whatsapp {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      width: auto !important;
      height: auto !important;
      min-width: 0 !important;
      min-height: 0 !important;
      margin: 0 3px !important;
      padding: 0 !important;
      border: none !important;
      background: transparent !important;
      box-shadow: none !important;
      cursor: pointer !important;
      line-height: 1 !important;
      vertical-align: middle !important;
      flex: 0 0 auto !important;
      transition: transform 0.15s ease, opacity 0.15s ease;
    }

    .btn-cpj-whatsapp:hover {
      opacity: 0.85;
      transform: scale(1.08);
    }

    .cpj-whatsapp-icon {
      width: 15px;
      height: 15px;
      max-width: none !important;
      margin: 0 !important;
      padding: 0 !important;
      object-fit: contain !important;
      border-radius: 3px;
      display: block !important;
    }

    .cpj-modal-overlay {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background-color: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 999999;
    }

    .cpj-modal-container {
      background: #ffffff;
      padding: 24px;
      border-radius: 8px;
      width: 560px;
      max-width: 90%;
      max-height: calc(100vh - 32px);
      overflow-y: auto;
      box-sizing: border-box;
      box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2);
      font-family: Arial, sans-serif;
      color: #333333;
    }

    .cpj-modal-container h3 {
      margin-top: 0;
      color: #075e54;
    }

    .cpj-title-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      margin-bottom: 8px;
    }

    .cpj-title-row h3 {
      margin: 0;
    }

    .cpj-title-actions {
      margin-left: auto;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .cpj-btn-config-link {
      background: transparent;
      border: 1px solid #d7dee2;
      border-radius: 6px;
      padding: 4px 8px;
      font-size: 12px;
      color: #075e54;
      cursor: pointer;
      font-weight: bold;
    }

    .cpj-btn-config-link:hover {
      border-color: #25d366;
      background: #f5fff9;
    }

    .cpj-name-warning {
      padding: 4px 10px;
      border: 1px solid #d32f2f;
      border-radius: 6px;
      background: #ffeb3b;
      color: #c62828;
      font-size: 12px;
      font-weight: bold;
    }

    .cpj-input {
      width: 100%;
      padding: 8px 10px;
      margin: 6px 0 12px 0;
      border: 1px solid #ccc;
      border-radius: 4px;
      box-sizing: border-box;
      font-family: inherit;
      font-size: 13px;
    }

    .cpj-field-label {
      display: block;
      font-size: 12px;
      font-weight: bold;
      color: #243036;
      margin-top: 8px;
    }

    .cpj-field-hint {
      display: block;
      font-size: 11px;
      color: #65727a;
      margin: -6px 0 10px 0;
      line-height: 1.35;
    }

    .cpj-status {
      min-height: 16px;
      margin: 0 0 16px 0;
      color: #b00020;
      font-size: 12px;
    }

    .cpj-contact-summary {
      display: grid;
      gap: 8px;
      margin: 12px 0 14px 0;
      padding: 12px;
      border: 1px solid #d7dee2;
      border-radius: 8px;
      background: #f8fafb;
    }

    .cpj-contact-row {
      display: grid;
      grid-template-columns: 88px minmax(0, 1fr);
      gap: 10px;
      align-items: baseline;
    }

    .cpj-contact-label {
      color: #65727a;
      font-size: 12px;
      font-weight: bold;
    }

    .cpj-contact-value {
      color: #243036;
      font-size: 14px;
      overflow-wrap: anywhere;
    }

    .cpj-contact-status {
      margin: 0 0 14px 0;
      padding: 10px 12px;
      border: 1px solid #d7dee2;
      border-radius: 8px;
      background: #f8fafb;
      color: #65727a;
      font-size: 13px;
    }

    .cpj-contact-status-ok {
      border-color: #b9e4ca;
      background: #f1fbf5;
      color: #146b36;
    }

    .cpj-contact-status-warning {
      border-color: #f2d48d;
      background: #fff8e7;
      color: #7a5200;
    }

    .cpj-contact-status-error {
      border-color: #f0b7c0;
      background: #fff4f6;
      color: #b00020;
    }

    .cpj-rd-name {
      margin: 0 0 14px 0;
      padding: 10px 12px;
      border: 1px solid #d7dee2;
      border-radius: 8px;
      background: #f8fafb;
    }

    .cpj-rd-name[hidden] {
      display: none;
    }

    .cpj-rd-name-diff {
      border-color: #f2d48d;
      background: #fff8e7;
    }

    .cpj-action-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 10px;
    }

    .cpj-action-card {
      display: grid;
      gap: 6px;
      min-height: 92px;
      padding: 14px;
      border: 1px solid #d7dee2;
      border-radius: 8px;
      background: #ffffff;
      color: #243036;
      cursor: pointer;
      font: inherit;
      text-align: left;
    }

    .cpj-action-card:hover {
      border-color: #25d366;
      background: #f5fff9;
    }

    .cpj-action-card:disabled {
      cursor: not-allowed;
      opacity: 0.55;
    }

    .cpj-action-title {
      color: #075e54;
      font-size: 14px;
      font-weight: bold;
    }

    .cpj-action-description {
      color: #65727a;
      font-size: 12px;
      line-height: 1.35;
    }

    .cpj-template-header {
      margin: 14px 0 8px 0;
      font-weight: bold;
    }

    .cpj-template-list {
      display: grid;
      gap: 8px;
      max-height: min(360px, 36vh);
      overflow-y: auto;
      padding: 2px 4px 2px 2px;
    }

    .cpj-template-card {
      display: grid;
      gap: 6px;
      width: 100%;
      padding: 12px;
      border: 1px solid #d7dee2;
      border-radius: 8px;
      background: #ffffff;
      color: #243036;
      cursor: pointer;
      font: inherit;
      text-align: left;
    }

    .cpj-template-card:hover {
      border-color: #25d366;
      background: #f5fff9;
    }

    .cpj-template-card:focus-visible {
      outline: 2px solid #128c7e;
      outline-offset: 2px;
    }

    .cpj-template-card-selected {
      border-color: #128c7e;
      background: #eefaf7;
      box-shadow: inset 3px 0 0 #128c7e;
    }

    .cpj-template-title {
      color: #075e54;
      font-size: 14px;
      font-weight: bold;
      overflow-wrap: anywhere;
    }

    .cpj-template-message {
      display: -webkit-box;
      color: #333333;
      font-size: 13px;
      line-height: 1.35;
      overflow: hidden;
      overflow-wrap: anywhere;
      line-clamp: 4;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 4;
    }

    .cpj-template-meta {
      color: #65727a;
      font-size: 11px;
      overflow-wrap: anywhere;
    }

    .cpj-template-preview {
      display: grid;
      gap: 8px;
      margin: 12px 0 6px 0;
      padding: 12px;
      border: 1px solid #b9e4ca;
      border-radius: 8px;
      background: #f1fbf5;
    }

    .cpj-template-preview[hidden] {
      display: none;
    }

    .cpj-template-preview-title {
      color: #146b36;
      font-size: 12px;
      font-weight: bold;
    }

    .cpj-template-preview-body {
      color: #243036;
      font-size: 13px;
      line-height: 1.4;
      max-height: 24vh;
      overflow-y: auto;
      overflow-wrap: anywhere;
      white-space: pre-wrap;
    }

    .cpj-template-loading,
    .cpj-template-empty {
      padding: 14px;
      border: 1px solid #d7dee2;
      border-radius: 8px;
      color: #65727a;
      font-size: 13px;
    }

    .cpj-modal-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
    }

    .cpj-btn {
      padding: 8px 16px;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-weight: bold;
    }

    .cpj-btn:disabled {
      cursor: not-allowed;
      opacity: 0.55;
    }

    .cpj-btn-primary {
      background-color: #25d366;
      color: white;
    }

    .cpj-btn-secondary {
      background-color: #e0e0e0;
      color: #333333;
    }

    textarea[name="h[obs]"].cpj-textarea-expandida,
    textarea[id="h[obs]"].cpj-textarea-expandida {
      min-height: 110px !important;
      resize: vertical !important;
    }
  `);

  // ==========================================================================
  // ARMAZENAMENTO E REDE (API TALLOS / RD STATION CONVERSAS)
  // ==========================================================================

  function limparTokenInput(valor) {
    let limpo = String(valor || "").trim();
    if (/^token\s*=/i.test(limpo)) {
      limpo = limpo.replace(/^token\s*=\s*/i, "").trim();
    }
    if (/^bearer\s+/i.test(limpo)) {
      limpo = limpo.replace(/^bearer\s+/i, "").trim();
    }
    return limpo;
  }

  function getStoredToken() {
    return limparTokenInput(GM_getValue(STORAGE_TOKEN_KEY, ""));
  }

  function setStoredToken(token) {
    GM_setValue(STORAGE_TOKEN_KEY, limparTokenInput(token));
  }

  function getStoredOperatorId() {
    const salvo = String(GM_getValue(STORAGE_OPERATOR_ID_KEY, "") || "").trim();
    return salvo || DEFAULT_OPERATOR_ID;
  }

  function setStoredOperatorId(operatorId) {
    const limpo = String(operatorId || "").trim();
    GM_setValue(STORAGE_OPERATOR_ID_KEY, limpo || DEFAULT_OPERATOR_ID);
  }

  function getHeaders() {
    const token = getStoredToken();
    if (!token) {
      throw new Error("Token JWT do RD Station Conversas nao configurado.");
    }

    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    };
  }

  function gmRequestJson(url, { method = "GET", headers = {}, body = null } = {}) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method,
        url,
        headers,
        data: body ? JSON.stringify(body) : undefined,
        onload: (res) => {
          let payload = null;
          try {
            payload = res.responseText ? JSON.parse(res.responseText) : null;
          } catch (_) {
            payload = null;
          }
          resolve({
            ok: res.status >= 200 && res.status < 300,
            status: res.status,
            payload,
            rawText: res.responseText || ""
          });
        },
        onerror: () => {
          reject(new Error("Falha de rede ao comunicar com o servidor."));
        },
        ontimeout: () => {
          reject(new Error("Tempo limite excedido ao comunicar com o servidor."));
        }
      });
    });
  }

  function extrairMensagemErroApi(payload, fallbackMessage) {
    if (payload && typeof payload === "object") {
      return payload.message || payload.error || fallbackMessage;
    }
    return fallbackMessage;
  }

  async function listarTemplatesApi() {
    const res = await gmRequestJson(`${RD_STATION_API_BASE_URL}/template/all`, {
      method: "GET",
      headers: getHeaders()
    });

    if (!res.ok) {
      throw new Error(extrairMensagemErroApi(res.payload, `Erro ao listar templates (HTTP ${res.status})`));
    }

    return res.payload;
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

  function obterTemplatesBloqueadosCache() {
    try {
      const cached = GM_getValue(BLOCKED_TEMPLATES_CACHE_KEY, []);
      return Array.isArray(cached) ? cached : [];
    } catch (error) {
      console.warn("[CPJ WhatsApp] Erro ao ler cache de templates bloqueados:", error);
      return [];
    }
  }

  async function obterTemplatesBloqueadosApi() {
    try {
      const res = await gmRequestJson(`${BLOCKED_TEMPLATES_URL}?_t=${Date.now()}`, {
        method: "GET"
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const lista = normalizarListaTemplatesBloqueados(res.payload);
      GM_setValue(BLOCKED_TEMPLATES_CACHE_KEY, lista);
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
    const res = await gmRequestJson(`${RD_STATION_API_BASE_URL}/contacts/${encodeURIComponent(celPhone)}/exists`, {
      method: "GET",
      headers: getHeaders()
    });

    if (res.status === 404 || contatoNaoEncontrado(res.payload)) {
      return {
        exists: false,
        payload: res.payload
      };
    }

    if (!res.ok) {
      throw new Error(extrairMensagemErroApi(res.payload, "Erro ao verificar contato"));
    }

    return {
      exists: interpretarContatoExiste(res.payload),
      payload: res.payload
    };
  }

  async function verificarContatoExisteApi(celPhone, fullName) {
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

  async function criarContatoWhatsappBusinessApi(celPhone, fullName) {
    const res = await gmRequestJson(`${RD_STATION_API_BASE_URL}/contacts/whatsapp-business-by-brokers`, {
      method: "POST",
      headers: getHeaders(),
      body: {
        cel_phone: celPhone,
        full_name: fullName,
        integration: DEFAULT_CONTACT_INTEGRATION
      }
    });

    if (!res.ok) {
      throw new Error(extrairMensagemErroApi(res.payload, "Erro ao criar contato"));
    }

    const contatoApi = obterContatoDaResposta(res.payload);

    return {
      exists: true,
      fullName: contatoApi?.full_name || fullName,
      nomeRd: contatoApi?.full_name || fullName,
      contactId: contatoApi?._id || contatoApi?.id || null,
      response: res.payload
    };
  }

  function normalizarVariaveisTemplate(variables) {
    if (!Array.isArray(variables)) return [];
    return variables.map((variable) => String(variable ?? ""));
  }

  async function enviarMensagemTemplateApi(telefone, templateId, variables = []) {
    const operatorId = getStoredOperatorId();
    if (!operatorId) {
      throw new Error("Operator ID nao configurado");
    }

    const verificacao = await verificarContatoExisteApi(telefone).catch((err) => {
      throw new Error(`Nao foi possivel confirmar o cadastro do contato: ${err.message}`);
    });

    if (!verificacao?.exists) {
      throw new Error("Envio bloqueado: contato nao cadastrado no sistema.");
    }

    const res = await gmRequestJson("https://api.tallos.com.br/v3/messages/template/send", {
      method: "POST",
      headers: getHeaders(),
      body: {
        recipient_number: telefone,
        template_message_id: templateId,
        sent_by: "operator",
        operator_id: operatorId,
        variables: normalizarVariaveisTemplate(variables)
      }
    });

    if (!res.ok) {
      throw new Error(extrairMensagemErroApi(res.payload, "Erro no envio"));
    }
  }

  // ==========================================================================
  // MENU TAMPERMONKEY E MODAL DE CONFIGURAÇÃO DO TOKEN
  // ==========================================================================

  function renderizarConfiguracaoToken(modal, contatoParaRetorno = null) {
    const tokenAtual = getStoredToken();
    const operatorIdAtual = getStoredOperatorId();

    modal.innerHTML = `
      <div class="cpj-modal-container">
        <h3>Configurar CPJ WhatsApp</h3>
        <p style="font-size: 13px; color: #4a555c; margin-top: 0;">
          Informe o token JWT do RD Station Conversas (Tallos). Ele fica salvo apenas neste navegador.
        </p>

        <label class="cpj-field-label" for="cpj-input-token">Token JWT (RD Station Conversas)</label>
        <input
          id="cpj-input-token"
          class="cpj-input"
          type="password"
          placeholder="Cole aqui o token JWT..."
          value="${escaparHtml(tokenAtual)}"
          autocomplete="off"
        />
        <span class="cpj-field-hint">
          Voce pode colar apenas o token ou a linha <code>token=...</code> do arquivo <code>.env</code>.
        </span>

        <label class="cpj-field-label" for="cpj-input-operator">Operator ID</label>
        <input
          id="cpj-input-operator"
          class="cpj-input"
          type="text"
          placeholder="${escaparHtml(DEFAULT_OPERATOR_ID)}"
          value="${escaparHtml(operatorIdAtual)}"
          autocomplete="off"
        />

        <p id="cpj-config-feedback" class="cpj-status" aria-live="polite"></p>

        <div class="cpj-modal-actions">
          <button id="cpj-btn-mostrar-token" type="button" class="cpj-btn cpj-btn-secondary">Mostrar/Ocultar</button>
          <button id="cpj-btn-fechar-config" type="button" class="cpj-btn cpj-btn-secondary">
            ${contatoParaRetorno ? "Voltar" : "Cancelar"}
          </button>
          <button id="cpj-btn-salvar-config" type="button" class="cpj-btn cpj-btn-primary">Salvar Token</button>
        </div>
      </div>
    `;

    const inputToken = modal.querySelector("#cpj-input-token");
    const inputOperator = modal.querySelector("#cpj-input-operator");
    const feedback = modal.querySelector("#cpj-config-feedback");

    modal.querySelector("#cpj-btn-mostrar-token").onclick = () => {
      inputToken.type = inputToken.type === "password" ? "text" : "password";
    };

    modal.querySelector("#cpj-btn-fechar-config").onclick = () => {
      if (contatoParaRetorno && getStoredToken()) {
        renderizarPainelContato(modal, contatoParaRetorno);
      } else {
        modal.remove();
      }
    };

    modal.querySelector("#cpj-btn-salvar-config").onclick = () => {
      const novoToken = limparTokenInput(inputToken.value);
      if (!novoToken) {
        feedback.textContent = "Informe um token JWT valido antes de salvar.";
        return;
      }

      setStoredToken(novoToken);
      setStoredOperatorId(inputOperator.value);

      if (contatoParaRetorno) {
        renderizarPainelContato(modal, contatoParaRetorno);
      } else {
        alert("Token salvo com sucesso!");
        modal.remove();
      }
    };
  }

  function abrirModalConfiguracao() {
    const docAlvo = window.top?.document || document;
    const modalAntigo = docAlvo.getElementById("modal-cpj-whatsapp");
    if (modalAntigo) modalAntigo.remove();

    const modal = docAlvo.createElement("div");
    modal.id = "modal-cpj-whatsapp";
    modal.className = "cpj-modal-overlay";
    docAlvo.body.appendChild(modal);

    renderizarConfiguracaoToken(modal, null);
  }

  // Registra o comando apenas no frame principal para não duplicar entradas no menu do Tampermonkey
  if (window.self === window.top && typeof GM_registerMenuCommand === "function") {
    GM_registerMenuCommand("Configurar Token RD Station / Tallos", abrirModalConfiguracao);
  }

  // ==========================================================================
  // INTERAÇÃO COM O CPJ (IFRAME MEIO, TELEFONES E MODAL WHATSAPP)
  // ==========================================================================

  function obterDocumentoIframeMeio() {
    try {
      const iframeTop = window.top?.document?.querySelector('#meio, iframe[name="meio"]');
      if (iframeTop) {
        const doc = iframeTop.contentDocument || iframeTop.contentWindow?.document;
        if (doc) return doc;
      }
    } catch (_) {}

    try {
      const iframeParent = window.parent?.document?.querySelector('#meio, iframe[name="meio"]');
      if (iframeParent) {
        const doc = iframeParent.contentDocument || iframeParent.contentWindow?.document;
        if (doc) return doc;
      }
    } catch (_) {}

    try {
      const iframeAtual = document.querySelector('#meio, iframe[name="meio"]');
      if (iframeAtual) {
        const doc = iframeAtual.contentDocument || iframeAtual.contentWindow?.document;
        if (doc) return doc;
      }
    } catch (_) {}

    try {
      if (window.top?.frames?.["meio"]?.document) {
        return window.top.frames["meio"].document;
      }
    } catch (_) {}

    return null;
  }

  function cadastrarAtendimento(textoMensagem) {
    const docMeio = obterDocumentoIframeMeio();

    if (!docMeio) {
      console.warn("[CPJ WhatsApp] Não foi possível aceder ao conteúdo do iframe 'meio'.");
      alert("Iframe 'meio' não encontrado ou inacessível.");
      return;
    }

    const textarea = docMeio.querySelector('textarea[name="h[obs]"], textarea[id="h[obs]"], textarea#h\\[obs\\]');

    if (!textarea) {
      console.warn("[CPJ WhatsApp] Textarea de observação não encontrada dentro do iframe 'meio'.");
      alert("Textarea não encontrada dentro do iframe meio.");
      return;
    }

    textarea.focus();
    textarea.value = String(textoMensagem || "");

    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.dispatchEvent(new Event("change", { bubbles: true }));

    const submitBtn = docMeio.evaluate(
      "//input[@type = 'submit' and @id= 'submit_atendimento']",
      docMeio,
      null,
      XPathResult.FIRST_ORDERED_NODE_TYPE,
      null
    ).singleNodeValue;

    if (!submitBtn) {
      console.warn("[CPJ WhatsApp] Botão submit_atendimento não encontrado.");
      alert("Botão de submit do atendimento não encontrado.");
      return;
    }

    submitBtn.click();
    console.log("[CPJ WhatsApp] Atendimento preenchido e submetido!");
  }

  function obterTelefones() {
    return document.querySelectorAll(".melhor-contato .tel-item");
  }

  function extrairTelefone(card) {
    const textoTel = card.textContent || "";
    return formatarTelefoneParaApi(textoTel);
  }

  function extrairNomeContato(card) {
    const itemNome = card.querySelector(".item-nome");
    const textoNome = itemNome?.textContent || "";
    const nome = textoNome.replace(/^nome:\s*/i, "").trim();
    const nomeNormalizado = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

    return nome && nomeNormalizado !== "sem informacao" ? nome : "";
  }

  function dddValido(ddd) {
    const numero = Number(ddd);
    return numero >= 11 && numero <= 99;
  }

  function telefoneLocalValido(telefone) {
    const ddd = telefone.slice(0, 2);
    const numero = telefone.slice(2);

    if (!dddValido(ddd)) return false;
    if (numero.length === 9) return numero.startsWith("9");
    if (numero.length === 8) return /^[2-9]/.test(numero);
    return false;
  }

  function encontrarTelefoneBrasileiro(digitos) {
    const candidatos = [];
    const telefoneComPais = digitos.match(/^55(\d{10,11})/);

    for (let indice = 0; indice <= digitos.length - 10; indice += 1) {
      [11, 10].forEach((tamanho) => {
        const telefone = digitos.slice(indice, indice + tamanho);

        if (telefone.length === tamanho && telefoneLocalValido(telefone)) {
          candidatos.push({ telefone, indice });
        }
      });
    }

    if (telefoneComPais && telefoneLocalValido(telefoneComPais[1])) {
      candidatos.push({
        telefone: telefoneComPais[1],
        indice: 0
      });
    }

    candidatos.sort((a, b) => {
      const prioridadeCelular = Number(b.telefone.length === 11) - Number(a.telefone.length === 11);
      if (prioridadeCelular !== 0) return prioridadeCelular;
      return a.indice - b.indice;
    });

    return candidatos[0]?.telefone || "";
  }

  function formatarTelefoneParaApi(valor) {
    const digitos = String(valor || "").replace(/\D/g, "");
    if (!digitos) return "";

    const telefone = encontrarTelefoneBrasileiro(digitos);
    return telefone ? `55${telefone}` : "";
  }

  function obterListaTemplates(payload) {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.templates)) return payload.templates;
    if (Array.isArray(payload?.template_messages)) return payload.template_messages;
    if (Array.isArray(payload?.results)) return payload.results;
    return [];
  }

  function obterIdTemplate(template) {
    return template.id || template._id || template.template_message_id || template.hash || template.uuid;
  }

  function obterNomeTemplate(template) {
    return (
      template.name ||
      template.nome ||
      template.title ||
      template.label ||
      template.template_name ||
      template.identifier ||
      obterIdTemplate(template)
    );
  }

  function obterMensagemTemplate(template) {
    const mensagemDireta =
      template.message ||
      template.mensagem ||
      template.text ||
      template.body ||
      template.content ||
      template.template_text ||
      template.message_text;

    if (mensagemDireta) return String(mensagemDireta);

    const componentes = template.components || template.template_components || template.structure?.components;
    if (Array.isArray(componentes)) {
      const componenteCorpo = componentes.find((componente) => {
        const tipo = String(componente.type || componente.tipo || "").toLowerCase();
        return tipo === "body" || tipo === "corpo";
      });

      const textoComponente =
        componenteCorpo?.text ||
        componenteCorpo?.texto ||
        componenteCorpo?.content ||
        componenteCorpo?.body;

      if (textoComponente) return String(textoComponente);
    }

    return "Mensagem do template nao disponivel na resposta da API.";
  }

  function obterMetadadosTemplate(template) {
    return [template.category, template.categoria, template.status, template.language, template.language_code]
      .filter(Boolean)
      .map(String)
      .join(" | ");
  }

  function criarVariaveisTemplate(contato) {
    return [contato.nome];
  }

  function aplicarVariaveisTemplate(mensagem, variaveis) {
    return String(mensagem || "").replace(/\{\{\s*(\d+)\s*\}\}/g, (placeholder, indice) => {
      return variaveis[Number(indice) - 1] || placeholder;
    });
  }

  function criarCardTemplate(template, selecionarTemplate) {
    const templateId = obterIdTemplate(template);
    const card = document.createElement("button");
    card.type = "button";
    card.className = "cpj-template-card";
    card.dataset.templateId = templateId;
    card.setAttribute("aria-pressed", "false");

    const titulo = document.createElement("span");
    titulo.className = "cpj-template-title";
    titulo.textContent = obterNomeTemplate(template);

    const mensagem = document.createElement("span");
    mensagem.className = "cpj-template-message";
    mensagem.textContent = obterMensagemTemplate(template);

    const metadados = obterMetadadosTemplate(template);
    if (metadados) {
      const meta = document.createElement("span");
      meta.className = "cpj-template-meta";
      meta.textContent = metadados;
      card.append(titulo, mensagem, meta);
    } else {
      card.append(titulo, mensagem);
    }

    card.onclick = () => selecionarTemplate(template, card);
    return card;
  }

  async function carregarTemplates(lista, status, selecionarTemplate) {
    lista.innerHTML = `<div class="cpj-template-loading">Carregando templates...</div>`;
    status.textContent = "";

    try {
      const [templatesPayload, listaBloqueados] = await Promise.all([
        listarTemplatesApi(),
        obterTemplatesBloqueadosApi()
      ]);

      const templatesBloqueados = new Set(
        Array.isArray(listaBloqueados)
          ? listaBloqueados.map((nome) => String(nome || "").trim()).filter(Boolean)
          : []
      );

      const templates = obterListaTemplates(templatesPayload)
        .filter(obterIdTemplate)
        .filter((template) => !templatesBloqueados.has(String(obterNomeTemplate(template)).trim()));

      if (!templates.length) {
        lista.innerHTML = `<div class="cpj-template-empty">Nenhum template disponivel</div>`;
        status.textContent = "A API respondeu, mas nao retornou templates.";
        return;
      }

      lista.innerHTML = "";
      templates.forEach((template) => {
        lista.appendChild(criarCardTemplate(template, selecionarTemplate));
      });
    } catch (error) {
      lista.innerHTML = `<div class="cpj-template-empty">Erro ao carregar templates</div>`;
      status.textContent = error.message;
    }
  }

  function escaparHtml(valor) {
    const div = document.createElement("div");
    div.textContent = valor ?? "";
    return div.innerHTML;
  }

  function criarLinhaResumo(label, valor) {
    return `
      <div class="cpj-contact-row">
        <span class="cpj-contact-label">${escaparHtml(label)}</span>
        <span class="cpj-contact-value">${escaparHtml(valor)}</span>
      </div>
    `;
  }

  function atualizarStatusContato(statusEl, texto, tipo = "") {
    statusEl.className = `cpj-contact-status ${tipo}`.trim();
    statusEl.textContent = texto;
  }

  function atualizarNomeRd(modal, contato, nomeRd, visivel = true) {
    const container = modal.querySelector("#cpj-rd-name");
    if (!container) return;

    if (!visivel) {
      container.hidden = true;
      container.innerHTML = "";
      return;
    }

    const nome = String(nomeRd || "").trim();
    container.hidden = false;
    container.classList.toggle(
      "cpj-rd-name-diff",
      Boolean(nome) && nome.toLowerCase() !== String(contato.nome || "").trim().toLowerCase()
    );
    container.innerHTML = criarLinhaResumo("Nome no RD", nome || "Nome nao informado pela API");
  }

  function atualizarBotaoChat(contato, btnChatContato) {
    const contactId = contato.contactId || "";
    btnChatContato.hidden = !contactId;
    btnChatContato.disabled = !contactId;

    if (!contactId) {
      btnChatContato.onclick = null;
      return;
    }

    btnChatContato.onclick = () => {
      window.open(`https://app.tallos.com.br/app/chat/${encodeURIComponent(contactId)}`, "_blank", "noopener,noreferrer");
    };
  }

  function atualizarBotaoEnviarTemplate(contato, btnEnviarTemplate) {
    const cadastrado = Boolean(contato.isRegistered);
    btnEnviarTemplate.disabled = !cadastrado;

    const desc = btnEnviarTemplate.querySelector(".cpj-action-description");
    if (desc) {
      if (cadastrado) {
        desc.textContent = "Escolha uma mensagem aprovada para este contato.";
      } else {
        desc.textContent = "Cadastre o contato antes de enviar um template.";
      }
    }
  }

  function renderizarPainelContato(modal, contato) {
    if (!getStoredToken()) {
      renderizarConfiguracaoToken(modal, contato);
      return;
    }

    modal.innerHTML = `
      <div class="cpj-modal-container">
        <div class="cpj-title-row">
          <h3>WhatsApp</h3>
          <span class="cpj-name-warning">&#9888; Verificar grafia do nome antes de enviar!</span>
          <div class="cpj-title-actions">
            <button id="cpj-btn-abrir-config" class="cpj-btn-config-link" type="button" title="Configurar Token JWT">
              &#9881; Token
            </button>
          </div>
        </div>
        <div class="cpj-contact-summary">
          ${criarLinhaResumo("Nome", contato.nome)}
          ${criarLinhaResumo("Telefone", contato.telefone)}
        </div>

        <div id="cpj-contact-status" class="cpj-contact-status">Verificando cadastro...</div>

        <div id="cpj-rd-name" class="cpj-rd-name" hidden></div>

        <div class="cpj-action-grid">
          <button id="cpj-btn-enviar-template" class="cpj-action-card" type="button" disabled>
            <span class="cpj-action-title">Enviar template</span>
            <span class="cpj-action-description">Verificando cadastro do contato...</span>
          </button>
          <button id="cpj-btn-abrir-chat" class="cpj-action-card" type="button" hidden>
            <span class="cpj-action-title">Entrar no chat</span>
            <span class="cpj-action-description">Abrir diretamente a conversa desse contato na RD Conversas.</span>
          </button>
          <button id="cpj-btn-criar-contato" class="cpj-action-card" type="button" hidden>
            <span class="cpj-action-title">Criar contato</span>
            <span class="cpj-action-description">Cadastrar nome e telefone na RD Conversas.</span>
          </button>
        </div>

        <p id="cpj-contact-feedback" class="cpj-status" aria-live="polite"></p>

        <div class="cpj-modal-actions">
          <button id="cpj-btn-cancelar" class="cpj-btn cpj-btn-secondary" type="button">Cancelar</button>
        </div>
      </div>
    `;

    const statusContato = modal.querySelector("#cpj-contact-status");
    const feedback = modal.querySelector("#cpj-contact-feedback");
    const btnEnviarTemplate = modal.querySelector("#cpj-btn-enviar-template");
    const btnChatContato = modal.querySelector("#cpj-btn-abrir-chat");
    const btnCriarContato = modal.querySelector("#cpj-btn-criar-contato");

    modal.querySelector("#cpj-btn-abrir-config").onclick = () => renderizarConfiguracaoToken(modal, contato);
    modal.querySelector("#cpj-btn-cancelar").onclick = () => modal.remove();

    btnEnviarTemplate.onclick = () => {
      if (!contato.isRegistered) {
        alert("O contato precisa estar cadastrado antes de enviar um template.");
        return;
      }
      renderizarSelecaoTemplate(modal, contato);
    };

    atualizarBotaoChat(contato, btnChatContato);
    atualizarBotaoEnviarTemplate(contato, btnEnviarTemplate);

    btnCriarContato.onclick = async () => {
      btnCriarContato.disabled = true;
      feedback.textContent = "Criando contato...";

      try {
        const novoContato = await criarContatoWhatsappBusinessApi(contato.telefone, contato.nome);

        contato.isRegistered = true;
        contato.contactId = novoContato?.contactId || contato.contactId || "";
        btnCriarContato.hidden = true;
        atualizarStatusContato(statusContato, "Contato cadastrado", "cpj-contact-status-ok");
        atualizarNomeRd(modal, contato, novoContato?.nomeRd);
        atualizarBotaoChat(contato, btnChatContato);
        atualizarBotaoEnviarTemplate(contato, btnEnviarTemplate);
        feedback.textContent = "";
      } catch (error) {
        btnCriarContato.disabled = false;
        feedback.textContent = error.message;
      }
    };

    verificarContatoNoPainel(modal, contato, statusContato, btnChatContato, btnCriarContato, btnEnviarTemplate, feedback);
  }

  async function verificarContatoNoPainel(
    modal,
    contato,
    statusContato,
    btnChatContato,
    btnCriarContato,
    btnEnviarTemplate,
    feedback
  ) {
    atualizarStatusContato(statusContato, "Verificando cadastro...");
    btnCriarContato.hidden = true;
    feedback.textContent = "";

    try {
      const resultado = await verificarContatoExisteApi(contato.telefone, contato.nome);

      if (resultado?.exists) {
        contato.isRegistered = true;
        contato.contactId = resultado?.contactId || contato.contactId || "";
        atualizarStatusContato(statusContato, "Contato cadastrado", "cpj-contact-status-ok");
        atualizarNomeRd(modal, contato, resultado?.nomeRd);
        atualizarBotaoChat(contato, btnChatContato);
        atualizarBotaoEnviarTemplate(contato, btnEnviarTemplate);
        btnCriarContato.hidden = true;
        return;
      }

      contato.isRegistered = false;
      contato.contactId = "";
      atualizarNomeRd(modal, contato, null, false);
      atualizarStatusContato(statusContato, "Contato não cadastrado", "cpj-contact-status-warning");
      atualizarBotaoChat(contato, btnChatContato);
      atualizarBotaoEnviarTemplate(contato, btnEnviarTemplate);
      btnCriarContato.hidden = false;
      btnCriarContato.disabled = false;
    } catch (error) {
      contato.isRegistered = false;
      contato.contactId = "";
      atualizarBotaoChat(contato, btnChatContato);
      atualizarBotaoEnviarTemplate(contato, btnEnviarTemplate);
      atualizarStatusContato(statusContato, "Nao foi possivel verificar o cadastro", "cpj-contact-status-error");
      feedback.textContent = error.message;
    }
  }

  function renderizarSelecaoTemplate(modal, contato) {
    modal.innerHTML = `
      <div class="cpj-modal-container">
        <h3>Enviar mensagem</h3>
        <div class="cpj-contact-summary">
          ${criarLinhaResumo("Nome", contato.nome)}
          ${criarLinhaResumo("Telefone", contato.telefone)}
        </div>

        <div class="cpj-template-header">Selecione o Template:</div>
        <div id="cpj-template-list" class="cpj-template-list" role="group" aria-label="Templates disponiveis"></div>
        <div id="cpj-template-preview" class="cpj-template-preview" hidden>
          <span class="cpj-template-preview-title">Mensagem pronta para conferencia</span>
          <span id="cpj-template-preview-body" class="cpj-template-preview-body"></span>
        </div>
        <p id="cpj-template-status" class="cpj-status" aria-live="polite"></p>

        <div class="cpj-modal-actions">
          <button id="cpj-btn-voltar" class="cpj-btn cpj-btn-secondary" type="button">Voltar</button>
          <button id="cpj-btn-cancelar" class="cpj-btn cpj-btn-secondary" type="button">Cancelar</button>
          <button id="cpj-btn-disparar" class="cpj-btn cpj-btn-primary" type="button">Enviar Mensagem</button>
        </div>
      </div>
    `;

    let templateSelecionado = null;
    let variaveisTemplate = criarVariaveisTemplate(contato);
    const listaTemplates = modal.querySelector("#cpj-template-list");
    const previewTemplate = modal.querySelector("#cpj-template-preview");
    const previewTemplateBody = modal.querySelector("#cpj-template-preview-body");
    const statusTemplate = modal.querySelector("#cpj-template-status");
    const btnEnviar = modal.querySelector("#cpj-btn-disparar");
    btnEnviar.disabled = true;

    function selecionarTemplate(template, cardSelecionado) {
      templateSelecionado = template;
      variaveisTemplate = criarVariaveisTemplate(contato);
      const mensagemTemplate = obterMensagemTemplate(template);
      previewTemplateBody.textContent = aplicarVariaveisTemplate(mensagemTemplate, variaveisTemplate);
      previewTemplate.hidden = false;
      statusTemplate.textContent = "";
      btnEnviar.disabled = false;

      listaTemplates.querySelectorAll(".cpj-template-card").forEach((card) => {
        const selecionado = card === cardSelecionado;
        card.classList.toggle("cpj-template-card-selected", selecionado);
        card.setAttribute("aria-pressed", selecionado ? "true" : "false");
      });
    }

    carregarTemplates(listaTemplates, statusTemplate, selecionarTemplate);

    modal.querySelector("#cpj-btn-voltar").onclick = () => renderizarPainelContato(modal, contato);
    modal.querySelector("#cpj-btn-cancelar").onclick = () => modal.remove();

    btnEnviar.onclick = async () => {
      if (!contato.isRegistered) {
        alert("O contato precisa estar cadastrado antes de enviar o template.");
        return;
      }

      const templateId = templateSelecionado ? obterIdTemplate(templateSelecionado) : "";
      if (!templateId) {
        alert("Por favor, selecione um template antes de enviar.");
        return;
      }

      btnEnviar.disabled = true;
      btnEnviar.textContent = "Enviando...";

      try {
        await enviarMensagemTemplateApi(contato.telefone, templateId, variaveisTemplate);

        alert("Mensagem enviada com sucesso!");
        const mensagemPreenchida = aplicarVariaveisTemplate(
          obterMensagemTemplate(templateSelecionado),
          variaveisTemplate
        );
        const mensagemFinal = `Template enviado para ${contato.telefone}\n\n${mensagemPreenchida}`;
        modal.remove();
        cadastrarAtendimento(mensagemFinal);
      } catch (error) {
        alert("Erro ao enviar mensagem: " + (error?.message || "Falha desconhecida"));
        btnEnviar.disabled = false;
        btnEnviar.textContent = "Enviar Mensagem";
      }
    };
  }

  function abrirModalWhatsApp(contato) {
    const modalAntigo = document.getElementById("modal-cpj-whatsapp");
    if (modalAntigo) modalAntigo.remove();

    const modal = document.createElement("div");
    modal.id = "modal-cpj-whatsapp";
    modal.className = "cpj-modal-overlay";

    document.body.appendChild(modal);
    renderizarPainelContato(modal, contato);
  }

  function encontrarBotaoEditar(header) {
    const seletores = [
      "[title*='Editar' i]",
      "[title*='Alterar' i]",
      "[aria-label*='Editar' i]",
      "[data-original-title*='Editar' i]",
      "[onclick*='edit' i]",
      "[onclick*='alterar' i]",
      "[href*='edit' i]",
      "button[class*='edit' i], a[class*='edit' i], span[class*='edit' i], div[class*='edit' i]",
      "i[class*='edit' i], i[class*='pencil' i], i[class*='pen' i]",
      "svg[class*='edit' i], svg[class*='pencil' i], svg[class*='pen' i]",
      "img[src*='edit' i], img[src*='pencil' i], img[src*='alterar' i], img[alt*='editar' i]"
    ];

    let alvo = null;
    for (const seletor of seletores) {
      const encontrado = header.querySelector(seletor);
      if (encontrado) {
        alvo = encontrado;
        break;
      }
    }

    if (!alvo) {
      const clicaveis = Array.from(header.querySelectorAll("button, a, [role='button']"));
      alvo = clicaveis.find((el) => /\beditar\b/i.test(el.textContent || "")) || null;
    }

    if (!alvo && header.children.length >= 2) {
      const primeiroFilho = header.children[0];
      if (
        primeiroFilho &&
        (primeiroFilho.matches("a, button, span, i, svg, img") || primeiroFilho.querySelector("i, svg, img"))
      ) {
        alvo = primeiroFilho;
      }
    }

    if (!alvo) return null;

    let item = alvo;
    while (item.parentElement && item.parentElement !== header && header.contains(item.parentElement)) {
      const filhosVisiveis = Array.from(item.parentElement.children);
      if (filhosVisiveis.length > 1) {
        break;
      }
      item = item.parentElement;
    }

    return item;
  }

  function adequarTamanhoIcone(container, botao, iconeImg, referenciaPreferencial = null) {
    const candidatos = [];
    if (referenciaPreferencial) {
      const iconeInterno = referenciaPreferencial.matches("img, svg, i")
        ? referenciaPreferencial
        : referenciaPreferencial.querySelector("img, svg, i");
      if (iconeInterno) candidatos.push(iconeInterno);
      candidatos.push(referenciaPreferencial);
    }

    const outrosIcones = Array.from(container.querySelectorAll("img, svg, i, [class*='icon'], [class*='fa-']")).filter(
      (el) => !botao.contains(el) && !candidatos.includes(el)
    );

    candidatos.push(...outrosIcones);

    for (const el of candidatos) {
      const rect = el.getBoundingClientRect();
      if (rect.width >= 10 && rect.height >= 10 && rect.width <= 32 && rect.height <= 32) {
        const tamanho = Math.round(Math.min(rect.width, rect.height));
        iconeImg.style.width = `${tamanho}px`;
        iconeImg.style.height = `${tamanho}px`;
        return;
      }

      const estilo = window.getComputedStyle(el);
      const fontSize = parseFloat(estilo.fontSize);
      const classStr = typeof el.className === "string" ? el.className : el.getAttribute("class") || "";
      if (
        fontSize >= 10 &&
        fontSize <= 32 &&
        (el.tagName === "I" || classStr.includes("fa") || classStr.includes("icon"))
      ) {
        const tamanho = Math.round(fontSize);
        iconeImg.style.width = `${tamanho}px`;
        iconeImg.style.height = `${tamanho}px`;
        return;
      }
    }
  }

  function criarBotao(card) {
    if (card.querySelector(".btn-cpj-whatsapp")) return;

    const header = card.querySelector(".item-header, #item-header");
    if (!header) return;

    const botao = document.createElement("span");
    botao.setAttribute("role", "button");
    botao.tabIndex = 0;
    botao.className = "btn-cpj-whatsapp";
    botao.title = "WhatsApp";
    botao.setAttribute("aria-label", "WhatsApp");

    const icone = document.createElement("img");
    icone.src = WHATSAPP_ICON_DATA_URI;
    icone.alt = "WhatsApp";
    icone.className = "cpj-whatsapp-icon";
    botao.appendChild(icone);

    const acionarModal = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const telefone = extrairTelefone(card);
      if (!telefone) {
        alert("Nao foi possivel identificar o numero de telefone.");
        return;
      }

      const nome = extrairNomeContato(card);
      if (!nome) {
        alert("Nao foi possivel identificar o nome do contato.");
        return;
      }

      abrirModalWhatsApp({ telefone, nome });
    };

    botao.onclick = acionarModal;
    botao.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        acionarModal(e);
      }
    };

    const botaoEditar = encontrarBotaoEditar(header);
    if (botaoEditar) {
      const estiloEditar = window.getComputedStyle(botaoEditar);
      if (estiloEditar.float && estiloEditar.float !== "none") {
        botao.style.cssFloat = estiloEditar.float;
      }
      botaoEditar.insertAdjacentElement("afterend", botao);
    } else {
      header.appendChild(botao);
    }

    const containerIcones = botao.parentElement || header;
    const estiloContainer = window.getComputedStyle(containerIcones);
    if (estiloContainer.whiteSpace === "normal") {
      containerIcones.style.whiteSpace = "nowrap";
    }

    adequarTamanhoIcone(containerIcones, botao, icone, botaoEditar);
  }

  // ==========================================================================
  // TEMPLATE AUTOMÁTICO DE ACORDO FORMALIZADO
  // ==========================================================================

  function obterTextareaObservacao(doc = document) {
    return doc.querySelector('textarea[name="h[obs]"], textarea[id="h[obs]"], textarea#h\\[obs\\]');
  }

  const PESQUISA_ACORDO_FORMALIZADO_VALUE = "590";
  const PESQUISA_ACORDO_FORMALIZADO_TEXTO = "ACORDO FORMALIZADO";
  const OCORRENCIAS_ACORDO_VALUES = new Set(["69", "25", "24"]);
  const OCORRENCIAS_ACORDO_TEXTOS = new Set([
    "ACORDO ALVARA FORMALIZADO",
    "ACORDO PARCELADO FORMALIZADO",
    "ACORDO QUITACAO FORMALIZADO"
  ]);

  const TEMPLATE_OBSERVACAO_ACORDO = `Nome:
CPF:
Endereço completo com CEP:
Valor (À vista ou Parcelado):`;

  function normalizarTextoOpcao(texto) {
    return String(texto || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toUpperCase();
  }

  function opcaoCorrespondePesquisaAcordo(option) {
    if (!option) return false;
    return (
      String(option.value || "").trim() === PESQUISA_ACORDO_FORMALIZADO_VALUE &&
      normalizarTextoOpcao(option.textContent) === PESQUISA_ACORDO_FORMALIZADO_TEXTO
    );
  }

  function opcaoCorrespondeOcorrenciaAcordo(option) {
    if (!option) return false;
    const valor = String(option.value || "").trim();
    const texto = normalizarTextoOpcao(option.textContent);
    return OCORRENCIAS_ACORDO_VALUES.has(valor) && OCORRENCIAS_ACORDO_TEXTOS.has(texto);
  }

  function obterSelectsPesquisaEOcorrencia(escopo) {
    const selects = Array.from(escopo.querySelectorAll("select"));

    const selectPesquisa =
      selects.find((sel) => Array.from(sel.options).some(opcaoCorrespondePesquisaAcordo)) ||
      escopo.querySelector('select[name*="pesq" i], select[id*="pesq" i]');

    const selectOcorrencia =
      selects.find(
        (sel) => sel !== selectPesquisa && Array.from(sel.options).some(opcaoCorrespondeOcorrenciaAcordo)
      ) ||
      Array.from(escopo.querySelectorAll('select[name*="ocor" i], select[id*="ocor" i]')).find(
        (sel) => sel !== selectPesquisa
      ) ||
      null;

    return { selectPesquisa, selectOcorrencia };
  }

  function definirExpansaoTextareaObservacao(textarea, expandir) {
    if (!textarea) return;

    if (expandir) {
      if (textarea.dataset.cpjAlturaAjustada === "true") return;
      textarea.dataset.cpjRowsOriginal = textarea.getAttribute("rows") || "3";
      textarea.dataset.cpjAlturaAjustada = "true";
      textarea.classList.add("cpj-textarea-expandida");
      textarea.rows = 6;
      textarea.style.setProperty("min-height", "110px", "important");
      textarea.style.setProperty("height", "110px");
      textarea.style.setProperty("resize", "vertical", "important");
    } else if (textarea.dataset.cpjAlturaAjustada === "true") {
      const rowsOriginal = Number(textarea.dataset.cpjRowsOriginal) || 3;
      delete textarea.dataset.cpjAlturaAjustada;
      textarea.classList.remove("cpj-textarea-expandida");
      textarea.rows = rowsOriginal;
      textarea.style.removeProperty("min-height");
      textarea.style.removeProperty("height");
      textarea.style.removeProperty("resize");
    }
  }

  function verificarEPreencherTemplateAcordo(doc = document) {
    const textarea = obterTextareaObservacao(doc);
    if (!textarea) return;

    const escopo = textarea.form || doc;
    let { selectPesquisa, selectOcorrencia } = obterSelectsPesquisaEOcorrencia(escopo);

    if ((!selectPesquisa || !selectOcorrencia) && escopo !== doc) {
      const fallbackDoc = obterSelectsPesquisaEOcorrencia(doc);
      selectPesquisa = selectPesquisa || fallbackDoc.selectPesquisa;
      selectOcorrencia = selectOcorrencia || fallbackDoc.selectOcorrencia;
    }

    if (!selectPesquisa || !selectOcorrencia) return;

    const optPesquisa = selectPesquisa.options[selectPesquisa.selectedIndex];
    const optOcorrencia = selectOcorrencia.options[selectOcorrencia.selectedIndex];

    const combinacaoAtiva =
      opcaoCorrespondePesquisaAcordo(optPesquisa) &&
      opcaoCorrespondeOcorrenciaAcordo(optOcorrencia);

    definirExpansaoTextareaObservacao(textarea, combinacaoAtiva);

    const textoAtual = textarea.value.trim();

    if (combinacaoAtiva) {
      if (textoAtual === "" || textoAtual === TEMPLATE_OBSERVACAO_ACORDO.trim()) {
        if (textarea.value !== TEMPLATE_OBSERVACAO_ACORDO) {
          textarea.value = TEMPLATE_OBSERVACAO_ACORDO;
          textarea.dispatchEvent(new Event("input", { bubbles: true }));
          textarea.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
    } else if (textoAtual === TEMPLATE_OBSERVACAO_ACORDO.trim()) {
      textarea.value = "";
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
      textarea.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  function inicializarMonitoramentoTemplateAcordo(doc = document) {
    if (!doc || doc.__cpjTemplateAcordoMonitorado) return;
    doc.__cpjTemplateAcordoMonitorado = true;

    doc.addEventListener(
      "change",
      (event) => {
        if (event.target && event.target.matches && event.target.matches("select")) {
          verificarEPreencherTemplateAcordo(doc);
        }
      },
      true
    );

    verificarEPreencherTemplateAcordo(doc);
  }

  // ==========================================================================
  // OBSERVADOR DE PÁGINA
  // ==========================================================================

  function processarPagina() {
    const telefones = obterTelefones();
    if (telefones.length > 0) {
      telefones.forEach(criarBotao);
    }

    inicializarMonitoramentoTemplateAcordo(document);
    verificarEPreencherTemplateAcordo(document);

    const docMeio = obterDocumentoIframeMeio();
    if (docMeio && docMeio !== document) {
      inicializarMonitoramentoTemplateAcordo(docMeio);
      verificarEPreencherTemplateAcordo(docMeio);
    }
  }

  function iniciarObservador() {
    processarPagina();

    const observer = new MutationObserver(() => {
      processarPagina();
    });

    if (document.body) {
      observer.observe(document.body, {
        childList: true,
        subtree: true
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciarObservador);
  } else {
    iniciarObservador();
  }
})();
