# Git Tutor - Iniciando

Este projeto é uma aplicação React/Vite que usa TypeScript, Tailwind e a pilha TanStack.

## Requisitos

- Node.js 18+ (recomendado 20+)
- npm ou outro gerenciador de pacotes compatível

## Instalação

No diretório do projeto, rode:

```bash
npm install
```

Isso instala todas as dependências listadas em `package.json`.

## Rodando em modo de desenvolvimento

```bash
npm run dev
```

O Vite inicia um servidor de desenvolvimento. Normalmente o site fica disponível em `http://localhost:5173`.

## Build de produção

```bash
npm run build
```

Isso gera os arquivos otimizados na pasta `dist`.

## Pré-visualização da build

```bash
npm run preview
```

Use este comando para testar a versão de produção localmente.

## Qualidade de código

Para verificar o projeto com ESLint:

```bash
npm run lint
```

Para formatar o código com Prettier:

```bash
npm run format
```

## Git

Arquivos que não devem ser enviados ao GitHub já estão ignorados em `.gitignore`, incluindo:

- `node_modules/`
- `dist/`
- arquivos de lock específicos de gerenciadores de pacotes
- arquivos temporários de editores

Isso evita que dependências locais e artefatos de build sejam comprometidos no repositório.
