# Como gerar o FaunaLog.apk de graça no GitHub (sem instalar nada no PC!)

Este guia mostra cada clique para o **GitHub Actions** compilar automaticamente o **`FaunaLog.apk`** na nuvem — um app Android **100% independente, sem barrinha do Chrome, sem propagandas e 100% offline**.

---

## Passo 1 — Criar conta grátis no GitHub (se ainda não tiver)
1. Acesse [https://github.com/signup](https://github.com/signup).
2. Informe seu e-mail, crie uma senha e um nome de usuário.
3. Confirme o código enviado para o seu e-mail.

---

## Passo 2 — Criar um novo repositório para o FaunaLog
1. Logado no GitHub, clique no botão **`+`** no canto superior direito → **New repository** (*Novo repositório*).
2. Em **Repository name**, digite: `faunalog`
3. Pode deixar **Public** ou **Private** (ambos têm GitHub Actions gratuito!).
4. **Não** precisa marcar README nem .gitignore — clique direto no botão verde **Create repository**.

---

## Passo 3 — Subir os arquivos do projeto
1. Na página do repositório recém-criado, clique no link azul **`uploading an existing file`** (no meio da tela).
2. Abra a pasta do projeto no Explorador de Arquivos do Windows (`Win + R` e cole):
   ```text
   C:\Users\tmama\.gemini\antigravity\scratch\faunalog
   ```
3. **Selecione TODOS os arquivos e pastas** de dentro de `faunalog` (`Ctrl + A`) — **incluindo a pasta `.github`**, `assets`, `js`, `resources`, `scripts`, `index.html`, `styles.css`, `package.json`, `capacitor.config.json`.
   - *Dica importante:* se a pasta `.github` não aparecer no Explorador de Arquivos, clique em **Exibir → Mostrar → Itens ocultos** no Windows.
4. Arraste tudo para dentro da área de upload do GitHub e aguarde as barrinhas terminarem.
5. Role até o fim da página e clique no botão verde **Commit changes**.

> **Nota sobre o GitHub Web Upload:** às vezes o upload arrastado pela web bloqueia arquivos dentro de `.github/workflows/`. Se o GitHub avisar isso ou se a aba **Actions** ficar vazia:
> 1. Clique em **Add file → Create new file** no seu repositório.
> 2. No nome do arquivo, digite exatamente: `.github/workflows/build-android.yml`
> 3. Abra o arquivo `C:\Users\tmama\.gemini\antigravity\scratch\faunalog\.github\workflows\build-android.yml` no Bloco de Notas, copie todo o texto (`Ctrl + A`, `Ctrl + C`), cole no GitHub e clique em **Commit changes**.

---

## Passo 4 — Baixar o `FaunaLog.apk` pronto!
1. No topo do seu repositório no GitHub, clique na aba **Actions**.
2. Você verá o fluxo **"Gerar FaunaLog.apk (Android)"** rodando (bolinha amarela girando — leva cerca de **3 a 4 minutos** na primeira vez).
3. Quando ficar com o **check verde (✅)**, clique no título da execução concluída.
4. Role até a seção **Artifacts** (no rodapé da página) e clique em **`FaunaLog-APK`** para baixar!
5. Extraia o `.zip` baixado — lá dentro estará o **`FaunaLog.apk`**!

---

## Passo 5 — Instalar no celular Android
1. Passe o **`FaunaLog.apk`** para o celular (WhatsApp Web como Documento, Google Drive ou cabo USB).
2. Toque nele no celular → **Instalar** (se pedir permissão de fontes desconhecidas ou Play Protect, toque em *Permitir / Instalar assim mesmo*).
3. Pronto! O **FaunaLog** abre com ícone próprio, tela de abertura (splash screen), **sem barrinha do Chrome**, **sem anúncios**, com câmera e GPS nativos!

---

### Dica extra: mudar o nome do app direto no GitHub
Na aba **Actions → Gerar FaunaLog.apk (Android)**, existe o botão **Run workflow**. Clicando nele você pode até digitar outro **Nome do aplicativo** (ex.: `Faunário`) e **Package ID** (ex.: `com.seunome.faunario`) e gerar um novo `.apk` personalizado em 3 minutos!
