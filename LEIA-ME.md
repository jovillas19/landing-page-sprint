# Sprint® — Landing de lançamento

## Arquivos

- `index.html`, `styles.css`, `main.js`: a landing.
- `assets/img/`: fotos e logo (SVG) extraídos do brandbook.
- `apps-script/Code.gs`: script que grava os cadastros na planilha.

## Planilha

**Sprint — Lista de lançamento (cadastros da landing)**
https://docs.google.com/spreadsheets/d/1-QfaplEqzG7rIR3hddv1W3S6TUiGDTyqSgfDCNAQVb4/edit

- **Aba Cadastros:** uma linha por inscrição. Traz os campos obrigatórios, as perguntas opcionais, os UTMs e o dispositivo.
- **Aba Dashboard:**
  - indicadores de total, hoje, últimos 7 dias e % que respondeu as opcionais;
  - gráficos por dia, esporte, frequência, treino mais longo, o que usa hoje, origem e dispositivo;
  - top 10 cidades.

  Atualiza sozinha. Os dados do gráfico diário ficam nas colunas R:S, que estão ocultas.

## Ligar a landing à planilha (uma vez, ~3 min)

> **Status:** já ligada em 09/12/2026. A URL do App da Web está em `main.js` (`URL_PLANILHA`) e foi testada com envio real.

1. Abra a planilha e vá em **Extensões > Apps Script**.
2. Apague o conteúdo do editor, cole o conteúdo de `apps-script/Code.gs` e salve.
3. Clique em **Implantar > Nova implantação**, escolha o tipo **App da Web** e preencha:
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
4. Autorize o acesso e copie a URL que termina em `/exec`.
5. Em `main.js`, cole a URL em `var URL_PLANILHA = '';`.

Enquanto `URL_PLANILHA` estiver vazia, o formulário funciona em **modo teste**: mostra a tela de sucesso, mas não grava nada.

> Se mudar o `Code.gs` depois, use **Implantar > Gerenciar implantações > Editar > Nova versão**. Assim a URL continua a mesma.

## Fontes

A **TT Interphases** é paga. Até os arquivos chegarem, os títulos usam a **Inter Tight**. Quando chegarem, salve o arquivo como `assets/fonts/TTInterphases-BoldItalic.woff2` e ele passa a valer sozinho.

A **Cascadia Code** é carregada do Fontsource.

## Rodar localmente

```powershell
python -m http.server 5173
```

Depois, abra http://localhost:5173.
