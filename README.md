# Barbearia Imperial

Site de apresentação e agendamento de horários para uma barbearia. A interface inclui catálogo de serviços, equipe, galeria, formulário de agendamento, consulta de reservas e painel administrativo.

> **Importante:** este projeto não tem servidor próprio, banco de dados local instalado, `package.json` ou processo de compilação. O site é composto pelos arquivos estáticos descritos abaixo e carrega algumas bibliotecas pela internet. O funcionamento do agendamento entre computadores depende de configurar e disponibilizar o Firebase corretamente.

## Conteúdo do projeto

| Arquivo | Responsabilidade |
| --- | --- |
| `index.html` | Estrutura da página: navegação, apresentação, serviços, equipe, galeria, agendamento, contato, janelas do painel e inclusão dos recursos externos e do JavaScript. |
| `app.js` | Comportamento do site: menu, serviços, horários disponíveis, validação e criação de reservas, consulta pelo telefone, painel do proprietário e integração com Firebase ou armazenamento local. |
| `tailwind.config.js` | Personalização carregada pelo Tailwind CSS no navegador: paleta Imperial e famílias tipográficas. Não é uma configuração para compilar Tailwind. |
| `.vscode/settings.json` | Preferência do VS Code para o gerenciador de ambientes Python. Não é necessária para executar o site. |

O diretório `.venv`, se estiver presente, é um ambiente Python da máquina de desenvolvimento; não é uma dependência do site e não precisa ser transferido.

## Ferramentas e bibliotecas

### Necessárias para desenvolver e visualizar

- **Navegador moderno** (por exemplo, Chrome, Edge ou Firefox): executa e exibe a aplicação.
- **Visual Studio Code** (opcional, recomendado): editor de arquivos. A extensão **Live Server** pode iniciar um servidor local e atualizar a página durante as edições.
- **Servidor HTTP local**: necessário para abrir a aplicação por `http://localhost`, pois `app.js` usa módulos JavaScript. Abrir o HTML diretamente por `file://` pode impedir que os módulos carreguem.

### Recursos utilizados pela página

- **HTML5**: estrutura e conteúdo da página.
- **JavaScript moderno (ES modules)**: interações e regras da aplicação; não há framework JavaScript de interface.
- **Tailwind CSS via CDN**: classes de estilo carregadas pelo navegador a partir de `https://cdn.tailwindcss.com`. O projeto não instala nem compila o Tailwind.
- **Configuração JavaScript do Tailwind**: `tailwind.config.js` estende cores e fontes da identidade visual.
- **Google Fonts**: fontes Cinzel, Playfair Display e Plus Jakarta Sans.
- **Font Awesome 6.5.1 via CDN**: ícones.
- **Firebase JavaScript SDK 11.6.1**: módulos de autenticação e Cloud Firestore importados diretamente de `https://www.gstatic.com`. Usado quando o ambiente fornece uma configuração válida do Firebase.
- **`localStorage` do navegador**: alternativa local para guardar configurações e reservas quando o Firebase não está configurado ou não pode ser iniciado.
- **SVG embutido no HTML**: ilustrações vetoriais da página; não precisam de arquivos de imagem adicionais.

Os recursos carregados por CDN exigem conexão à internet. Sem ela, o conteúdo HTML pode abrir, mas fontes, estilos, ícones e módulos remotos podem não carregar.

### Ferramentas que não são necessárias

O projeto não tem `package.json` nem arquivo de dependências Node. Portanto, **não é necessário executar** `npm install`, `npm run build`, `npm start` ou `npm test`; esses scripts não estão definidos. Python também não é uma dependência da aplicação: pode ser usado somente como servidor HTTP local, se estiver instalado.

## Requisitos

- Windows, macOS ou Linux.
- Um navegador atualizado.
- Para editar: um editor de texto; VS Code é recomendado.
- Para executar localmente, escolha uma opção da próxima seção:
  - extensão **Live Server** no VS Code; ou
  - Python 3 instalado, para usar o servidor HTTP simples.
- Internet para acessar os CDNs e, se configurado, o Firebase.

## Executar localmente

### Opção A — VS Code com Live Server

1. Copie a pasta do projeto para o computador.
2. No VS Code, abra a pasta do projeto por **Arquivo > Abrir Pasta**.
3. Instale a extensão **Live Server** (autor: Ritwick Dey), caso ainda não esteja instalada.
4. Abra `index.html` e clique em **Go Live** na barra inferior, ou clique com o botão direito no arquivo e escolha **Open with Live Server**.
5. O navegador abrirá um endereço local, normalmente `http://127.0.0.1:5500`.
6. Para parar o servidor, encerre a sessão do Live Server no VS Code.

### Opção B — servidor HTTP do Python no Windows

Abra o PowerShell na pasta do projeto. Uma maneira de abrir o terminal já nessa pasta é clicar com o botão direito na pasta no Explorador de Arquivos e escolher **Abrir no Terminal**. Execute:

```powershell
py --version
py -m http.server 5500 --bind 127.0.0.1
```

O primeiro comando confirma se o iniciador do Python está disponível. O segundo inicia um servidor somente para desenvolvimento. Deixe a janela aberta e acesse <http://127.0.0.1:5500> no navegador. Para encerrar, volte ao PowerShell e pressione **Ctrl+C**.

Se `py` não for reconhecido, instale Python 3 e habilite o iniciador do Python durante a instalação. Em algumas instalações, o comando equivalente é:

```powershell
python -m http.server 5500 --bind 127.0.0.1
```

Se a porta 5500 já estiver ocupada, tente outra, por exemplo `5501`, e acesse `http://127.0.0.1:5501`.

> Este servidor não publica o site na internet; ele serve os arquivos apenas para desenvolvimento local.

## Comandos úteis

Estes comandos pressupõem que o terminal esteja aberto na pasta que contém `index.html`.

### Conferir a pasta e os arquivos (PowerShell)

```powershell
Get-Location
Get-ChildItem -Force
```

### Iniciar o servidor local com Python

```powershell
py -m http.server 5500 --bind 127.0.0.1
```

### Verificar versões de ferramentas opcionais

```powershell
py --version
node --version
npm --version
git --version
```

Node.js e npm não são necessários para este projeto como ele está hoje. Git só é necessário se você escolher o fluxo de versionamento descrito abaixo.

### Versionar o projeto com Git (opcional)

O projeto recebido pode não ter um repositório Git configurado. Para começar um histórico local, execute:

```powershell
git init
git add index.html app.js tailwind.config.js README.md
git commit -m "Documenta e versiona o site da barbearia"
```

Se o Git pedir a identidade de quem está criando os commits, configure-a uma vez. Troque os exemplos pelos seus dados:

```powershell
git config --global user.name "Seu nome"
git config --global user.email "seu-email@example.com"
```

Para conferir mudanças pendentes e os últimos commits:

```powershell
git status --short
git log --oneline -5
```

Os arquivos são adicionados individualmente para evitar incluir por acidente ambientes locais, como `.venv`. Para trabalhar em dois computadores usando um repositório remoto privado:

1. Crie um repositório privado no serviço Git escolhido.
2. No primeiro computador, configure o endereço do repositório e envie os arquivos:

```powershell
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/SEU_REPOSITORIO.git
git push -u origin main
```

Substitua `SEU_USUARIO` e `SEU_REPOSITORIO` pelos valores reais. Se o remoto já estiver configurado, não repita `git remote add origin`.

3. No segundo computador, clone o repositório:

```powershell
git clone https://github.com/SEU_USUARIO/SEU_REPOSITORIO.git
Set-Location SEU_REPOSITORIO
```

4. Para enviar mudanças feitas no segundo computador:

```powershell
git add index.html app.js tailwind.config.js README.md
git commit -m "Descreva a alteracao"
git push
```

5. Para obter mudanças já enviadas a partir de outro computador:

```powershell
git pull
```

Não coloque senhas, chaves privadas ou credenciais de produção em um repositório público. Antes de usar um remoto, confirme que ele é privado e que somente as pessoas autorizadas têm acesso.

## Dados, agendamentos e Firebase

### Quando o Firebase não está configurado

`app.js` procura a configuração do Firebase em variáveis globais fornecidas pelo ambiente que hospeda a aplicação (`__firebase_config`, além de valores opcionais como `__app_id` e `__initial_auth_token`). Essas variáveis **não são definidas pelos arquivos deste projeto**.

Se a configuração estiver ausente ou a inicialização falhar, o código usa `localStorage`:

- `barbearia_cfg_barbearia-imperial-default`: informações da barbearia e serviços.
- `barbearia_bookings_barbearia-imperial-default`: reservas locais.

Esses dados pertencem ao perfil do navegador e à origem do site naquele computador. Eles **não são sincronizados** com outro computador, navegador ou endereço do site. Limpar os dados do navegador também pode apagá-los. Para transferir as reservas, configurar o Firebase ou manter uma cópia segura dos dados por um procedimento apropriado; copiar somente os arquivos do site não copia o `localStorage`.

### Quando o Firebase está configurado

O código usa Firebase Authentication (login anônimo ou token fornecido pelo ambiente) e Cloud Firestore. As configurações da barbearia são lidas do documento `artifacts/{appId}/public/data/config_barbearia/geral`; as reservas são lidas da coleção `artifacts/{appId}/public/data/agendamentos`.

Para produção, a pessoa responsável pelo projeto deve configurar um projeto Firebase, autenticação, Firestore, regras de segurança e a forma segura de injetar as variáveis esperadas pelo ambiente. O SDK no navegador não substitui as regras de segurança do Firestore. Verifique as regras e permissões antes de publicar ou armazenar dados reais de clientes.

**O repositório não contém a configuração de um projeto Firebase nem regras de Firestore.** Assim, executar o site localmente não configura automaticamente o banco remoto.

### Acesso do proprietário

O código inclui o PIN inicial `1234`. Troque-o antes de usar o site com dados reais. O PIN do painel é uma barreira de interface no navegador, **não equivale a uma autenticação segura do proprietário**: a lógica do front-end e os dados enviados ao navegador não devem ser considerados secretos. Proteja operações e dados reais também no Firebase e nas regras do banco.

## Manutenção e alterações comuns

1. Faça uma cópia de segurança ou confirme que suas mudanças estão versionadas com Git.
2. Edite o arquivo relacionado:
   - texto, seções, estrutura ou elementos visuais: `index.html`;
   - comportamentos, agendamentos, validações ou painel: `app.js`;
   - cores e tipografia personalizadas do Tailwind: `tailwind.config.js`.
3. Abra o site usando um servidor local, não diretamente por `file://`.
4. Teste o fluxo alterado no navegador, incluindo telas estreitas e largas quando a interface afetada for responsiva.
5. Abra as ferramentas do desenvolvedor do navegador (**F12**) e confira a aba **Console** em busca de erros.
6. Se usar Git, revise e registre somente os arquivos intencionalmente alterados.

Não existe uma suíte automatizada de testes ou um processo de build no projeto atual. A verificação é manual no navegador. Caso sejam adicionadas dependências ou um processo de build no futuro, atualize também esta documentação e registre os comandos novos.

## Cópia de segurança e mudança de computador

### Maneira simples: copiar os arquivos

Copie `index.html`, `app.js`, `tailwind.config.js` e `README.md` para uma pasta ou arquivo ZIP. Não é necessário copiar `.venv` para executar o site. A pasta `.vscode` só é necessária se quiser manter preferências do editor. No outro computador, abra a pasta no VS Code e siga uma das opções de execução local.

### Maneira recomendada: Git privado

Use um repositório Git privado para manter o histórico e facilitar envio e recebimento das mudanças. Siga os comandos da seção **Versionar o projeto com Git**. O histórico Git salva os arquivos versionados, mas não salva dados do navegador nem configurações armazenadas somente no serviço de hospedagem/Firebase; mantenha cópias de segurança desses dados e configurações por meios seguros.

## Solução de problemas

### Página em branco ou JavaScript não funciona

- Confirme que abriu o endereço `http://127.0.0.1:5500` ou o endereço fornecido pelo Live Server, e não um caminho `file://`.
- Confirme que `index.html`, `app.js` e `tailwind.config.js` estão juntos na mesma pasta.
- Pressione **F12** e leia a primeira mensagem de erro na aba **Console**.
- Atualize a página sem cache com **Ctrl+F5**.

### Estilos, fontes ou ícones não aparecem

- Confirme a conexão à internet; Tailwind, Google Fonts e Font Awesome são carregados de CDNs.
- Verifique no Console e na aba **Network/Rede** do navegador se as requisições aos domínios externos falharam.
- Se a rede bloquear algum CDN, esses recursos podem não carregar; o projeto ainda não inclui cópias locais deles.

### O agendamento ou o painel não compartilha dados entre dispositivos

- Isso é esperado no modo `localStorage`: os dados ficam no navegador atual.
- Para sincronizar, confirme que o ambiente está fornecendo uma configuração Firebase válida, que Authentication está habilitada e que as regras do Firestore permitem as operações necessárias.
- Veja os erros da aba **Console** e as mensagens de permissão/autenticação; não resolva erros abrindo as regras do banco para acesso irrestrito.

### Reservas ou configurações locais desapareceram

- Verifique se está usando o mesmo navegador, perfil e endereço (origem/porta) de antes.
- Confira se os dados do site não foram apagados nas configurações de privacidade do navegador.
- Se o navegador foi limpo ou trocado, o `localStorage` não pode ser recuperado copiando os arquivos do projeto. Use uma cópia de segurança existente ou a base Firebase, se ela estava configurada.

### O servidor informa que a porta já está em uso

Inicie o servidor em outra porta, por exemplo:

```powershell
py -m http.server 5501 --bind 127.0.0.1
```

Abra <http://127.0.0.1:5501>.

### Não consigo executar `py`

Instale Python 3 no computador e tente novamente. Como alternativa, se o comando Python estiver disponível:

```powershell
python -m http.server 5500 --bind 127.0.0.1
```

### Como reportar um problema

Anote os passos que reproduzem o problema, o navegador utilizado e a mensagem de erro do Console. Remova telefones, nomes de clientes, tokens e quaisquer credenciais antes de compartilhar capturas de tela ou logs.
