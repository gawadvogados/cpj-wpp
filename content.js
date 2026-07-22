console.log("[CPJ WhatsApp] Script executando no frame:", window.location.href);

function obterTelefones() {
    // Busca os telefones diretamente no contexto/documento do frame atual
    return document.querySelectorAll(".melhor-contato .tel-item");
}

function criarBotao(card) {
    if (card.querySelector(".btn-cpj-whatsapp")) {
        return; // Botão já foi inserido
    }

    const titulo = card.querySelector(".item-titulo");
    if (!titulo) return;

    const botao = document.createElement("button");
    botao.className = "btn-cpj-whatsapp";
    botao.textContent = "WhatsApp";

    botao.onclick = (e) => {
        e.stopPropagation();
        alert("Funcionou!");
    };

    titulo.appendChild(botao);
    console.log("[CPJ WhatsApp] Botão inserido com sucesso em:", titulo);
}

function processarPagina() {
    const telefones = obterTelefones();
    if (telefones.length > 0) {
        telefones.forEach(criarBotao);
    }
}

// Observa alterações no DOM do frame atual (importante para SPAs e requisições AJAX)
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