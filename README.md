# Git Tutor - Iniciando

Este projeto é uma aplicação React/Vite que usa TypeScript, Tailwind e a pilha TanStack.

## Requisitos

- Docker
- Docker Compose (opcional para `docker-compose.yml`)

## Rodando em container

### Build e start

```bash
docker compose up --build
```

Isso cria o container, instala dependências dentro dele e expõe `http://localhost:3000`.

### Apenas iniciar o container

```bash
docker compose up
```

### Parar e remover container

```bash
docker compose down
```

## Quando não usar container

Se quiser rodar localmente sem container, mantenha o `.gitignore` e remova `node_modules/` do repositório antes de usar:

```bash
git rm -r --cached node_modules
rm -rf node_modules
```

## Rodando em modo de desenvolvimento (não container)

```bash
npm run dev
```

O Vite inicia um servidor de desenvolvimento em `http://127.0.0.1:3000`.

## Persistência do ITS

O projeto agora mantém um banco SQLite local em `.data/gittutor.sqlite` para sustentar o backend inicial do tutor.

Essa camada já cobre:

- progresso sincronizado por aluno
- identidade simples do aluno (nome e turma)
- painel agregado da turma no modo professor
- histórico de tentativas, bugs e dicas para leitura pedagógica
- recomendações adaptativas de próximo passo para o aluno
- trilha de recuperação, revisão espaçada e sequência progressiva de missões

O identificador do aluno é gerado no navegador e o restante dos dados é salvo pelo servidor local da aplicação.

## Build de produção

```bash
npm run build
```

Isso gera os arquivos otimizados na pasta `dist`.

## Pré-visualização da build

```bash
npm run preview
```

Use este comando para testar a versão de produção localmente. Por padrão, o preview do Vite usa `4173` a menos que você informe outra porta.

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
