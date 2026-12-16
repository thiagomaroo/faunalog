# Como instalar o FaunaLog no Android (PWA)

O **FaunaLog** já está configurado como um **Progressive Web App (PWA)** completo com:
- Ícones oficiais (`192x192` e `512x512` maskable)
- **Funcionamento 100% offline** via Service Worker (`sw.js`) e IndexedDB
- **Barra de navegação inferior** e botão flutuante (`+`) estilo app nativo Android
- **Botão "Tirar Foto"** que abre direto a câmera traseira do celular
- **Atalhos ao segurar o ícone** na tela inicial ("Novo Avistamento" e "Mapa")

---

## Passo 1 — Publicar grátis com HTTPS (2 minutos, sem instalar nada)

O Chrome no Android exige uma URL **HTTPS** para liberar a instalação do app. A forma mais rápida é usar o **Netlify Drop** (ou **GitHub Pages** / **Cloudflare Pages**):

### Opção mais rápida: Netlify Drop
1. Acesse [https://app.netlify.com/drop](https://app.netlify.com/drop) no navegador do computador.
2. Arraste a pasta inteira `C:\Users\tmama\.gemini\antigravity\scratch\faunalog` para dentro da página.
3. Em poucos segundos ele gera um link `https://...netlify.app` pronto para usar.

---

## Passo 2 — Instalar no celular Android

1. Abra o link HTTPS gerado no **Google Chrome** do seu celular Android.
2. Toque no botão **📲 Instalar App** no topo do FaunaLog (ou no menu `⋮` do Chrome → **"Instalar aplicativo"** / **"Adicionar à tela inicial"**).
3. Confirme em **Instalar**.
4. Pronto! O ícone do **FaunaLog** aparece na gaveta de aplicativos e na tela inicial, abre em tela cheia (sem barra do navegador) e funciona mesmo no meio de trilhas sem sinal.

---

## Opcional — Gerar um arquivo `.apk` ou `.aab` (Play Store)

Se você quiser um instalador `.apk` tradicional (sem instalar Android Studio no PC):
1. Depois de publicar no Passo 1, acesse [https://www.pwabuilder.com/](https://www.pwabuilder.com/).
2. Cole o link HTTPS do seu FaunaLog e clique em **Start**.
3. Clique em **Package for Stores → Android → Download Package**.
4. Ele gera automaticamente o pacote Android (`.apk` / `.aab`) pronto para instalar ou publicar!
