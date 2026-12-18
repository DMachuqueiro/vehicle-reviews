# Interface React

Segue o [guia de arranque](../README.md) para iniciar a API e a interface na mesma máquina. A aplicação usa React 18, React Router e Bootstrap.

| Página | Ação |
| --- | --- |
| `/events` | Consultar o catálogo paginado |
| `/event/:id` ou `/events/:id` | Abrir um carro e enviar uma avaliação |
| `/users` | Consultar utilizadores |
| `/users/new` | Criar um perfil |
| `/user/:id` | Consultar ou eliminar um perfil |

Os nomes das rotas de carros vêm do projeto-base. O [proxy de desenvolvimento](src/setupProxy.js) encaminha os pedidos JSON de `/users` e `/carros` para a API na porta 3000. A navegação HTML em `/users` continua a abrir a página React.

A configuração de exemplo usa `localhost:5050`. Se a porta 3000 aparecer ao iniciar o frontend, confirma que copiaste `.env.example` para `.env` dentro da pasta `frontend` e reinicia o servidor. Para publicar a versão compilada, configura o encaminhamento da API no servidor que serve os ficheiros estáticos.
