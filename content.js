console.log("[CPJ WhatsApp] Script executando no frame:", window.location.href);

// Templates (pelo título) que não podem ser usados e não são renderizados na lista
const TEMPLATES_BLOQUEADOS = [
  "super_contato_cliente_1790961769",
  "super_contato_advogados_1790963095"
];

function obterDocumentoIframeMeio() {
  try {
    // 1. Tenta obter o iframe a partir da janela raiz (window.top)
    const iframeTop = window.top?.document?.querySelector('#meio, iframe[name="meio"]');
    if (iframeTop) {
      const doc = iframeTop.contentDocument || iframeTop.contentWindow?.document;
      if (doc) return doc;
    }
  } catch (e) {
    // Bloqueio de cross-origin ignorado
  }

  try {
    // 2. Tenta no window.parent
    const iframeParent = window.parent?.document?.querySelector('#meio, iframe[name="meio"]');
    if (iframeParent) {
      const doc = iframeParent.contentDocument || iframeParent.contentWindow?.document;
      if (doc) return doc;
    }
  } catch (e) {}

  try {
    // 3. Tenta no documento atual
    const iframeAtual = document.querySelector('#meio, iframe[name="meio"]');
    if (iframeAtual) {
      const doc = iframeAtual.contentDocument || iframeAtual.contentWindow?.document;
      if (doc) return doc;
    }
  } catch (e) {}

  try {
    // 4. Acesso direto via window.top.frames (compatibilidade legado)
    if (window.top?.frames?.['meio']?.document) {
      return window.top.frames['meio'].document;
    }
  } catch (e) {}

  return null;
}

function cadastrarAtendimento(textoMensagem) {
  const docMeio = obterDocumentoIframeMeio();

  if (!docMeio) {
    console.warn("[CPJ WhatsApp] Não foi possível aceder ao conteúdo do iframe 'meio'.");
    alert("Iframe 'meio' não encontrado ou inacessível.");
    return;
  }

  // Procura a textarea dentro do iframe meio
  const textarea = docMeio.querySelector('textarea[name="h[obs]"], textarea[id="h[obs]"], textarea#h\\[obs\\]');

  if (!textarea) {
    console.warn("[CPJ WhatsApp] Textarea de observação não encontrada dentro do iframe 'meio'.");
    alert("Textarea não encontrada dentro do iframe meio.");
    return;
  }

  textarea.focus();
  textarea.value = String(textoMensagem || "");

  // Dispara os eventos para validações internas da página
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
  textarea.dispatchEvent(new Event("change", { bubbles: true }));

  // Clica no botão de submit do atendimento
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

function enviarMensagem(action, payload = {}) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ action, payload }, (resposta) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }

      resolve(resposta);
    });
  });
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
    const resposta = await enviarMensagem("LISTAR_TEMPLATES_API");

    if (!resposta?.sucesso) {
      throw new Error(resposta?.erro || "Falha ao carregar templates");
    }

    const templates = obterListaTemplates(resposta.templates)
      .filter(obterIdTemplate)
      .filter((template) => !TEMPLATES_BLOQUEADOS.includes(String(obterNomeTemplate(template)).trim()));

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
  div.textContent = valor;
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
  modal.innerHTML = `
    <div class="cpj-modal-container">
      <h3>WhatsApp</h3>
      <div class="cpj-contact-summary">
        ${criarLinhaResumo("Nome", contato.nome)}
        ${criarLinhaResumo("Telefone", contato.telefone)}
      </div>

      <div id="cpj-contact-status" class="cpj-contact-status">Verificando cadastro...</div>

      <div class="cpj-action-grid">
        <button id="cpj-btn-enviar-template" class="cpj-action-card" type="button" disabled>
          <span class="cpj-action-title">Enviar template</span>
          <span class="cpj-action-description">Verificando cadastro do contato...</span>
        </button>
        <button id="cpj-btn-abrir-chat" class="cpj-action-card" type="button" hidden>
          <span class="cpj-action-title">Entrar no chat</span>
          <span class="cpj-action-description">Abrir diretamente a conversa desse contato na Tallos.</span>
        </button>
        <button id="cpj-btn-criar-contato" class="cpj-action-card" type="button" hidden>
          <span class="cpj-action-title">Criar contato</span>
          <span class="cpj-action-description">Cadastrar nome e telefone no RD Station Conversas.</span>
        </button>
      </div>

      <p id="cpj-contact-feedback" class="cpj-status" aria-live="polite"></p>

      <div class="cpj-modal-actions">
        <button id="cpj-btn-cancelar" class="cpj-btn cpj-btn-secondary">Cancelar</button>
      </div>
    </div>
  `;

  const statusContato = document.getElementById("cpj-contact-status");
  const feedback = document.getElementById("cpj-contact-feedback");
  const btnEnviarTemplate = document.getElementById("cpj-btn-enviar-template");
  const btnChatContato = document.getElementById("cpj-btn-abrir-chat");
  const btnCriarContato = document.getElementById("cpj-btn-criar-contato");

  document.getElementById("cpj-btn-cancelar").onclick = () => modal.remove();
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
      const resposta = await enviarMensagem("CRIAR_CONTATO_API", {
        telefone: contato.telefone,
        nome: contato.nome
      });

      if (!resposta?.sucesso) {
        throw new Error(resposta?.erro || "Falha ao criar contato");
      }

      contato.isRegistered = true;
      contato.contactId = resposta.contato?.contactId || contato.contactId || "";
      btnCriarContato.hidden = true;
      atualizarStatusContato(statusContato, "Contato cadastrado", "cpj-contact-status-ok");
      atualizarBotaoChat(contato, btnChatContato);
      atualizarBotaoEnviarTemplate(contato, btnEnviarTemplate);
      feedback.textContent = "";
    } catch (error) {
      btnCriarContato.disabled = false;
      feedback.textContent = error.message;
    }
  };

  verificarContatoNoPainel(contato, statusContato, btnChatContato, btnCriarContato, btnEnviarTemplate, feedback);
}

async function verificarContatoNoPainel(contato, statusContato, btnChatContato, btnCriarContato, btnEnviarTemplate, feedback) {
  atualizarStatusContato(statusContato, "Verificando cadastro...");
  btnCriarContato.hidden = true;
  feedback.textContent = "";

  try {
    const resposta = await enviarMensagem("VERIFICAR_CONTATO_API", {
      telefone: contato.telefone,
      nome: contato.nome
    });

    if (!resposta?.sucesso) {
      throw new Error(resposta?.erro || "Falha ao verificar contato");
    }

    if (resposta.contato?.exists) {
      contato.isRegistered = true;
      contato.contactId = resposta.contato?.contactId || contato.contactId || "";
      atualizarStatusContato(statusContato, "Contato cadastrado", "cpj-contact-status-ok");
      atualizarBotaoChat(contato, btnChatContato);
      atualizarBotaoEnviarTemplate(contato, btnEnviarTemplate);
      btnCriarContato.hidden = true;
      return;
    }

    contato.isRegistered = false;
    contato.contactId = "";
    atualizarStatusContato(statusContato, "Contato nao cadastrado", "cpj-contact-status-warning");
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
        <button id="cpj-btn-voltar" class="cpj-btn cpj-btn-secondary">Voltar</button>
        <button id="cpj-btn-cancelar" class="cpj-btn cpj-btn-secondary">Cancelar</button>
        <button id="cpj-btn-disparar" class="cpj-btn cpj-btn-primary">Enviar Mensagem</button>
      </div>
    </div>
  `;

  let templateSelecionado = null;
  let variaveisTemplate = criarVariaveisTemplate(contato);
  const listaTemplates = document.getElementById("cpj-template-list");
  const previewTemplate = document.getElementById("cpj-template-preview");
  const previewTemplateBody = document.getElementById("cpj-template-preview-body");
  const statusTemplate = document.getElementById("cpj-template-status");
  const btnEnviar = document.getElementById("cpj-btn-disparar");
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

  document.getElementById("cpj-btn-voltar").onclick = () => renderizarPainelContato(modal, contato);
  document.getElementById("cpj-btn-cancelar").onclick = () => modal.remove();

  document.getElementById("cpj-btn-disparar").onclick = () => {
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

    chrome.runtime.sendMessage(
      {
        action: "ENVIAR_MENSAGEM_API",
        payload: {
          telefone: contato.telefone,
          templateId: templateId,
          variables: variaveisTemplate
        }
      },
      (resposta) => {
        if (resposta && resposta.sucesso) {
          alert("Mensagem enviada com sucesso!");
          const mensagemPreenchida = aplicarVariaveisTemplate(
            obterMensagemTemplate(templateSelecionado),
            variaveisTemplate
          );
          const mensagemFinal = `Template enviado para ${contato.telefone}\n\n${mensagemPreenchida}`;
          modal.remove();
          cadastrarAtendimento(mensagemFinal);
        } else {
          alert("Erro ao enviar mensagem: " + (resposta?.erro || "Falha desconhecida"));
          btnEnviar.disabled = false;
          btnEnviar.textContent = "Enviar Mensagem";
        }
      }
    );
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

function criarBotao(card) {
  // Se já tiver criado os botões neste card, ignora
  if (card.querySelector(".btn-cpj-whatsapp")) return;

  const titulo = card.querySelector(".item-titulo");
  if (!titulo) return;

  // Botão WhatsApp
  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "btn-cpj-whatsapp";
  botao.textContent = "WhatsApp";

  botao.onclick = (e) => {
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

  titulo.appendChild(botao);
}

function processarPagina() {
  const telefones = obterTelefones();
  if (telefones.length > 0) {
    telefones.forEach(criarBotao);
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
