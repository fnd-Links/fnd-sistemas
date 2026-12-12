# Guia de uso — FND Sistemas

## 1. Entrar na área administrativa

1. Abra https://fnd-links.github.io/fnd-sistemas/admin/
2. Na primeira vez, crie um token no GitHub (a própria tela mostra o passo a passo):
   - Settings > Developer settings > Personal access tokens > Fine-grained tokens
   - Repository access: somente `fnd-Links/fnd-sistemas`
   - Permissions > Contents: Read and write
3. Cole o token e clique em Entrar.

O token fica guardado só no seu navegador. Sem um token válido da sua conta,
ninguém consegue alterar nada pelo painel.

## 2. Alterar as informações de um programa

1. Clique no programa na lista da esquerda.
2. Altere nome, resumo, descrição, recursos, requisitos ou cor.
3. Clique em **Publicar alterações**.

## 3. Publicar uma versão com o ZIP (sem abrir o GitHub)

Antes da primeira vez, configure a ponte de envio (item 3.1).

1. No programa, clique em **Cadastrar nova versão**.
2. Preencha o número (ex.: `1.0.0`), a data e o que mudou.
3. Em **Arquivo ZIP do programa**, escolha o ZIP (até 100 MB cada).
4. Clique em **Enviar ZIP e publicar** e espere a barra chegar ao fim, sem fechar a página.

O painel confere se o arquivo é mesmo um ZIP, calcula o SHA-256, cria a release
com a tag certa (ex.: `fnd-organiza-v1.0.0`), envia o ZIP, publica a release e
atualiza o portal. Em cerca de um minuto a versão nova aparece no site.

Se a versão já tinha um ZIP com o mesmo nome, o painel pergunta se troca.
Enquanto uma versão não tem link de download, o portal mostra
"Download em breve" para aquele programa.

### 3.1 Ponte de envio (uma vez só)

O GitHub não aceita receber o ZIP de uma release vindo direto de outro site pelo
navegador. Por isso o painel manda o ZIP para uma "ponte" na sua conta grátis do
Cloudflare, e a ponte entrega no GitHub. A ponte não guarda token nem arquivo,
só aceita pedidos desta área administrativa, só arquivos .zip de até 100 MB, e
só entrega no repositório deste portal. Quem autoriza o envio é o próprio GitHub,
pelo seu token.

1. No painel, clique em **Ponte de envio** e depois em **Copiar o código da ponte**.
2. Clique em **Abra o Cloudflare**, crie um Worker com o nome `fnd-ponte` e clique em Implantar.
3. Clique em **Editar código**, apague tudo, cole o código e clique em Implantar.
4. Copie o endereço do Worker (termina em `.workers.dev`), cole no painel e clique em **Testar a ponte**.
5. Clique em **Publicar alterações** para guardar o endereço.

O código da ponte fica em `ponte/worker.js`. Teste: `node tests/ponte.test.mjs`.

### 3.2 Jeito antigo, pelo GitHub

Ainda funciona, em **Outras opções (pelo GitHub)**: **Criar rascunho da
release**, abrir a release no GitHub, arrastar o ZIP, **Publish release** e,
de volta ao painel, **Buscar arquivo da release** e **Publicar alterações**.

## 4. Substituir uma versão antiga

Cadastre a versão nova (item 3). A versão mais recente com arquivo vira a
versão atual do portal; as anteriores continuam no histórico. Para tirar uma
versão do histórico, use **Remover esta versão**. Para apagar o ZIP, apague a
release na página de Releases do GitHub.

## 5. Adicionar um programa novo

1. Clique em **Adicionar programa** e digite o nome.
2. Preencha as informações e publique.

A página do programa passa a existir automaticamente em
`programa.html?id=<identificador>`.

## 6. Regras que o painel confere antes de publicar

- Identificadores únicos, só com letras minúsculas, números e hífen.
- Versões no formato `1.0.0`, sem repetição dentro do mesmo programa.
- Links de download sempre em `https://`.
- Um link de release deste repositório só é aceito na versão e no programa a
  que a tag pertence. Não dá para apontar o FND Controle de Acesso PRO para um
  ZIP do FND Vigia, nem o contrário.

## 7. Editar sem o painel

`data/programas.json` pode ser editado direto no GitHub. Depois de editar,
rode `node tests/validar.mjs` para conferir.

## 8. Onde fica cada texto do site

| O que você quer mudar | Onde mexer |
| --- | --- |
| Nome, resumo, descrição, recursos, requisitos e cor de um programa | Painel administrativo (ou `data/programas.json`) |
| Versões, novidades e links de download | Painel administrativo (ou `data/programas.json`) |
| Endereço da ponte de envio | Painel administrativo, item "Ponte de envio" |
| Frase de abertura, passos de "Como baixar e instalar", texto do Suporte, rodapé e contatos | Painel administrativo, item "Textos do site e contatos" |
| Títulos das seções e menu do topo | `index.html` |
| Logomarca | `assets/img/` (`logo-512.webp`, `logo-96.png`, `icone-180.png`) |
| Cores do site | começo de `assets/css/site.css` |

Para editar um arquivo direto no GitHub: abra o arquivo no repositório, clique
no lápis (Edit this file), altere o texto e clique em **Commit changes**. O
portal se atualiza em cerca de um minuto.

No `data/programas.json`, altere só o que está entre aspas e mantenha as
aspas e as vírgulas no lugar. No `index.html`, altere só o texto que aparece
entre as marcações, por exemplo em `<h3>Escolha o programa</h3>` mude apenas
`Escolha o programa`.
