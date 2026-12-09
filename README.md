# CPJ WhatsApp

Integração de WhatsApp (RD Station Conversas / Tallos) e preenchimento automático de templates de observação de acordo no **CPJ-Cobrança** (`https://app.leviatan.com.br/*`).

---

## Instalação via Tampermonkey (Recomendado — Atualização Automática)

Com o **Tampermonkey**, você instala apenas **1 vez** no navegador de cada usuário e todas as atualizações futuras são baixadas automaticamente a partir do GitHub.

### Passo 1: Remover a extensão antiga (se estiver instalada)
Para evitar botões duplicados na tela, acesse `chrome://extensions/` (ou `edge://extensions/`) e **remova/desative** a extensão manual antiga **CPJ WhatsApp**.

### Passo 2: Instalar a extensão Tampermonkey no navegador
- **Google Chrome:** [Tampermonkey na Chrome Web Store](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)
- **Microsoft Edge:** [Tampermonkey na Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/tampermonkey/iikmkjmpaadaobahmlepeloendndfphd)

> **Importante (Chrome Manifest V3):** No Chrome, após instalar o Tampermonkey, vá em `chrome://extensions/`, clique em **Detalhes** no card do Tampermonkey e ative a chave **"Permitir scripts de usuário"** (*Allow User Scripts*) — ou ative o **Modo do desenvolvedor** no canto superior direito de `chrome://extensions/`.

### Passo 3: Instalar o script `CPJ WhatsApp`
Abra o link abaixo no navegador com o Tampermonkey ativo; ele abrirá automaticamente a tela de instalação — basta clicar em **Instalar**:

👉 **[https://raw.githubusercontent.com/gawadvogados/cpj-wpp/main/cpj-wpp.user.js](https://raw.githubusercontent.com/gawadvogados/cpj-wpp/main/cpj-wpp.user.js)**

### Passo 4: Configurar o Token JWT (1 única vez por navegador)
1. Abra o CPJ (`https://app.leviatan.com.br/`).
2. Ao clicar no ícone do **WhatsApp** pela primeira vez (ou clicando no ícone do **Tampermonkey** na barra do navegador → **Configurar Token RD Station / Tallos**), será exibida a janela de configuração.
3. Cole o **Token JWT** do RD Station Conversas / Tallos e clique em **Salvar Token**.
   - O token fica salvo localmente apenas naquele navegador (`GM_setValue`), sem ficar exposto no GitHub.
   - Se precisar trocar o token no futuro, clique no botão **⚙ Token** no topo do modal do WhatsApp ou pelo menu do Tampermonkey.

---

## Como lançar atualizações para todos os usuários

Sempre que você fizer uma alteração no código:

1. Atualize as alterações em `cpj-wpp.user.js`.
2. **Incremente o número da versão** na linha `@version` no topo do `cpj-wpp.user.js` (ex.: de `1.2.0` para `1.2.1` ou `1.3.0`).
   - *O Tampermonkey só baixa a atualização quando o `@version` no GitHub é maior que a versão instalada no navegador do usuário.*
3. Faça `git commit` e `git push` para a branch `main`:
   ```bash
   git add cpj-wpp.user.js
   git commit -m "feat: nova funcionalidade"
   git push origin main
   ```

Pronto! O Tampermonkey de todos os usuários verificará o `@updateURL` automaticamente e atualizará o script sem precisar reinstalar nada.  
*(Se quiser forçar a atualização imediata em uma máquina específica para testar, basta clicar no ícone do Tampermonkey → Painel → clicar na data de última atualização ou "Verificar atualizações de scripts de usuário").*
