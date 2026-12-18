# Backend ADAD — Grupo 02

Para uma demonstração local com o frontend, usa o [guia principal](../README.md). Este documento descreve a configuração original com dois shards.

**Mestrado em Inteligência Artificial**

**UC:** Armazenamento de Dados em Ambientes Descentralizados

**Estudantes:** David Machuqueiro; Mariana Andrade.

Neste projeto desenvolvemos uma API de gestão de carros, utilizadores e avaliações, utilizando Node.js, Express e MongoDB.

Neste README apresentamos a organização da solução e os passos necessários para instalar, configurar, executar e testar a aplicação, bem como a descrição dos endpoints disponíveis. A configuração inicial é realizada uma única vez; os arranques seguintes estão descritos na secção 8.

## 1. Instalar e verificar as ferramentas

São necessários Node.js, npm, MongoDB Community Server e mongosh. Compass, Postman e VS Code permitem, respetivamente, explorar dados, testar pedidos e editar código. Postman é a ferramenta de teste indicada no enunciado.

| Ferramenta | Versão utilizada no projeto |
| --- | --- |
| Node.js | 26.13.0 LTS |
| MongoDB Community Server | 9.0.4 |
| mongosh | 2.14.1 |
| Express, instalado pelo npm | 5.3.0 |
| Driver mongodb, instalado pelo npm | 7.8.0 |
| Compass | 1.53.2 |
| Postman | 12.36.2 |

## 2. Abrir a pasta do projeto e instalar as dependências

Entrar na pasta `backend` do repositório. Abrir a pasta que contém **este README e package.json** no VS Code e escolher **Terminal > New Terminal**. Também se pode abrir essa pasta no Explorador e escolher **Abrir no Terminal**.

Todos os comandos npm e a importação do JSON pressupõem que o PowerShell está nessa pasta. Confirmar:

```
Get-Location
Test-Path -LiteralPath '.\package.json'
Test-Path -LiteralPath '.\carros.json'
```

Os dois últimos comandos devem devolver `True`. Esta verificação evita depender do nome de utilizador, da localização do Desktop ou do OneDrive.

Na primeira execução dessa cópia, instalar as dependências:

```
npm.cmd ci
npm.cmd ls --depth=0
```

`npm ci` instala as versões do lockfile; não é necessário instalar Express e mongodb globalmente. `npm.cmd` evita eventuais bloqueios de npm.ps1 pelo PowerShell. Não é necessário alterar políticas de execução.

Ainda não iniciar o backend se o cluster e as coleções não estiverem preparados.

## 3. Organização do cluster e verificação das portas

O cluster utilizado no projeto é composto por quatro componentes MongoDB, com as funções e portas indicadas na tabela seguinte.

| Componente | Função | Porta | Replica set |
| --- | --- | --- | --- |
| Config server | Guarda os metadados de organização do cluster | 27019 | configReplSet |
| Shard 1 | Guarda documentos, incluindo users do grupo 0 | 27018 | shard1ReplSet |
| Shard 2 | Guarda documentos, incluindo users do grupo 1 | 27017 | shard2ReplSet |
| Router mongos | Recebe e encaminha os pedidos para o cluster | 27020 | Não se aplica |
| Backend Express | Recebe os pedidos HTTP | 3000 | Não se aplica |

A base de dados da aplicação chama-se `project`. Contém `carros`, `users` e `reviews`.

Apenas `users` está fragmentada nesta solução. Cada replica set tem um único membro, como no exercício académico; não há redundância entre membros.

**PowerShell — antes de iniciar cópias dos processos:**

```
netstat -ano | Select-String ':(27017|27018|27019|27020|3000)\s+.*LISTENING'
```

Uma linha `LISTENING` indica que já há um processo nessa porta. Não iniciar outra instância na mesma porta ou na mesma pasta de dados. Se os componentes deste projeto já estiverem a funcionar, reutilizá-los e verificar o estado; se for um processo de outro projeto, não o terminar sem o identificar.

## 4. Criar pastas e iniciar o MongoDB

**As pastas seguintes pertencem a este cluster.** Se já contiverem dados de outro projeto, escolher pastas diferentes e adaptar os quatro comandos de forma consistente. Não apagar nem substituir pastas de dados para resolver um erro de arranque.

Na primeira preparação, executar no PowerShell:

```
$clusterRoot = Join-Path $env:USERPROFILE 'mongo_cluster'
foreach ($folder in 'configdb', 'shard1', 'shard2', 'router') {
  $folderPath = Join-Path $clusterRoot $folder
  New-Item -ItemType Directory -Path $folderPath -Force
}
```

Os dados ficam na pasta pessoal do utilizador, fora da pasta do código. Cada instância tem o seu próprio dbpath. O router não guarda documentos e não utiliza dbpath.

Abrir quatro janelas/separadores PowerShell para A, B, C e D, mais um terminal E para administração. **Manter os quatro processos abertos enquanto se utiliza o projeto.**

### 4.1. Terminal A — config server

```
$mongod = 'C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe'
$dbPath = Join-Path $env:USERPROFILE 'mongo_cluster\configdb'
$arguments = @(
  '--configsvr', '--replSet', 'configReplSet',
  '--port', '27019', '--dbpath', $dbPath,
  '--bind_ip', 'localhost'
)
& $mongod @arguments
```

O processo permanece em execução neste terminal e apresenta mensagens de funcionamento. Os restantes componentes devem ser iniciados em terminais separados.

**Só na primeira configuração**, no terminal E abrir o mongosh:

```
mongosh --host localhost --port 27019
```

Agora **no mongosh**, inicializar e verificar:

```
rs.initiate({
  _id: 'configReplSet',
  configsvr: true,
  members: [{ _id: 0, host: 'localhost:27019' }]
})
```

```
db.hello()
```

Esperar `setName: 'configReplSet'` e `isWritablePrimary: true`. A eleição pode demorar alguns segundos; repetir apenas `db.hello()` até estar pronto. Depois escrever `exit` no mongosh para voltar ao PowerShell do terminal E. Não fechar o terminal A.

### 4.2. Terminal B — shard 1

```
$mongod = 'C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe'
$dbPath = Join-Path $env:USERPROFILE 'mongo_cluster\shard1'
$arguments = @(
  '--shardsvr', '--replSet', 'shard1ReplSet',
  '--port', '27018', '--dbpath', $dbPath,
  '--bind_ip', 'localhost'
)
& $mongod @arguments
```

**Só na primeira configuração**, no terminal E, PowerShell:

```
mongosh --host localhost --port 27018
```

**No mongosh:**

```
rs.initiate({
  _id: 'shard1ReplSet',
  members: [{ _id: 0, host: 'localhost:27018' }]
})
```

```
db.hello()
```

Confirmar `shard1ReplSet` e `isWritablePrimary: true`; depois escrever `exit`. Deixar B aberto.

### 4.3. Terminal C — shard 2

```
$mongod = 'C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe'
$dbPath = Join-Path $env:USERPROFILE 'mongo_cluster\shard2'
$arguments = @(
  '--shardsvr', '--replSet', 'shard2ReplSet',
  '--port', '27017', '--dbpath', $dbPath,
  '--bind_ip', 'localhost'
)
& $mongod @arguments
```

**Só na primeira configuração**, no terminal E, PowerShell:

```
mongosh --host localhost --port 27017
```

**No mongosh:**

```
rs.initiate({
  _id: 'shard2ReplSet',
  members: [{ _id: 0, host: 'localhost:27017' }]
})
```

```
db.hello()
```

Confirmar `shard2ReplSet` e `isWritablePrimary: true`; depois escrever `exit`. Deixar C aberto.

### 4.4. Terminal D — router

Quando os três conjuntos estiverem prontos, executar no PowerShell do terminal D:

```
$mongos = 'C:\Program Files\MongoDB\Server\9.0\bin\mongos.exe'
$arguments = @(
  '--configdb', 'configReplSet/localhost:27019',
  '--port', '27020', '--bind_ip', 'localhost'
)
& $mongos @arguments
```

No terminal E, PowerShell, ligar ao router:

```
mongosh 'mongodb://localhost:27020/project'
```

**No mongosh:**

```
db.hello()
```

Esperar `msg: 'isdbgrid'`. Significa que a ligação é ao router, não a um shard.

## 5. Configuração inicial das coleções e do sharding

**Esta secção é executada uma única vez numa base nova.** Num computador já preparado, seguir a secção 8. Se um comando indicar que o conjunto ou a coleção já existe, verificar o estado e executar apenas os passos em falta. Não é necessário apagar coleções para voltar a iniciar a aplicação.

Todos os blocos JavaScript seguintes são para o **mongosh ligado a `mongodb://localhost:27020/project`**, no terminal E.

### 5.1. Associar os shards

```
sh.addShard('shard1ReplSet/localhost:27018')
sh.addShard('shard2ReplSet/localhost:27017')
db.adminCommand({ listShards: 1 })
```

Devem aparecer os dois nomes com os endereços indicados. O resultado `ok: 1` confirma a aceitação de cada comando.

### 5.2. Criar users

```
db.createCollection('users', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'nome', 'email', 'partitionKey'],
      properties: {
        _id: { bsonType: 'objectId' },
        nome: { bsonType: 'string', minLength: 1 },
        email: { bsonType: 'string', minLength: 1 },
        partitionKey: { bsonType: 'int', enum: [0, 1] }
      }
    }
  },
  validationLevel: 'strict',
  validationAction: 'error'
})
```

### 5.3. Criar carros

```
db.createCollection('carros', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: [
        '_id', 'id', 'marca', 'modelo', 'ano', 'combustivel',
        'potencia_cv', 'cor', 'preco_eur', 'caixa_velocidades'
      ],
      properties: {
        _id: { bsonType: 'objectId' },
        id: { bsonType: 'int', minimum: 1 },
        marca: { bsonType: 'string', minLength: 1 },
        modelo: { bsonType: 'string', minLength: 1 },
        ano: { bsonType: 'int', minimum: 1 },
        combustivel: { bsonType: 'string', minLength: 1 },
        potencia_cv: { bsonType: 'int', minimum: 1 },
        cor: { bsonType: 'string', minLength: 1 },
        preco_eur: { bsonType: 'int', minimum: 0 },
        caixa_velocidades: { bsonType: 'string', minLength: 1 }
      }
    }
  },
  validationLevel: 'strict',
  validationAction: 'error'
})
```

### 5.4. Criar reviews

```
db.createCollection('reviews', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'userId', 'carroId', 'score', 'data'],
      properties: {
        _id: { bsonType: 'objectId' },
        userId: { bsonType: 'objectId' },
        carroId: { bsonType: 'objectId' },
        score: { bsonType: 'int', minimum: 1, maximum: 5 },
        comentario: { bsonType: 'string' },
        data: { bsonType: 'date' }
      }
    }
  },
  validationLevel: 'strict',
  validationAction: 'error'
})
```

`required` define os campos obrigatórios; `bsonType` exige os tipos guardados no MongoDB; `minimum`, `maximum` e `enum` restringem valores. `strict` e `error` fazem rejeitar documentos inválidos. Estas regras complementam a validação feita pela API.

### 5.5. Índices, zonas e fragmentação de users

```
db.users.createIndex({ partitionKey: 1, _id: 1 })
db.reviews.createIndex({ userId: 1, carroId: 1 }, { unique: true })

sh.enableSharding('project')
sh.addShardToZone('shard1ReplSet', 'shardA')
sh.addShardToZone('shard2ReplSet', 'shardB')

sh.updateZoneKeyRange(
  'project.users',
  { partitionKey: 0, _id: new MinKey() },
  { partitionKey: 1, _id: new MinKey() },
  'shardA'
)

sh.updateZoneKeyRange(
  'project.users',
  { partitionKey: 1, _id: new MinKey() },
  { partitionKey: 2, _id: new MinKey() },
  'shardB'
)

sh.shardCollection('project.users', { partitionKey: 1, _id: 1 })
```

Os intervalos incluem o limite inferior e excluem o superior. Como partitionKey aceita apenas 0 e 1, o grupo 0 é associado a shardA e o grupo 1 a shardB. MinKey permite abranger os identificadores ObjectId de cada grupo.

As zonas são definidas antes da fragmentação para facilitar a distribuição inicial da coleção vazia. Numa coleção já fragmentada com estas regras, não repetir a preparação: consultar o estado. `sh.enableSharding` é mantido na sequência do exercício, embora já não seja obrigatório antes de fragmentar uma coleção nas versões atuais.

```
sh.status()
sh.balancerCollectionStatus('project.users')
db.users.getIndexes()
db.reviews.getIndexes()
```

Aguardar `balancerCompliant: true`, repetindo apenas a consulta se ainda estiver a aplicar as zonas. O índice único das reviews impede repetir o par utilizador/carro.

## 6. Importar os 30 carros, uma única vez

O ficheiro `carros.json` está junto deste README. A importação é feita pelo mongosh e não exige instalar mongoimport ou criar um script adicional.

Se o terminal E estiver no mongosh, escrever `exit`. **No PowerShell, abrir/entrar na pasta do backend que contém o JSON**, conforme a secção 2, e confirmar:

```
Test-Path -LiteralPath '.\carros.json'
$env:ADAD_DATASET = (Resolve-Path -LiteralPath '.\carros.json').Path
mongosh 'mongodb://localhost:27020/project'
```

O primeiro comando deve devolver `True`. A variável ADAD_DATASET passa o caminho completo do ficheiro ao Shell, sem depender do nome de utilizador ou da pasta do repositório.

**No mongosh**, colar o bloco completo, incluindo as chavetas exteriores:

```
{
  if (db.getName() !== 'project') {
    throw new Error('Selecionar a base project antes de importar.')
  }
  const fs = require('fs')
  if (!process.env.ADAD_DATASET) {
    throw new Error('Definir ADAD_DATASET no PowerShell antes de abrir mongosh.')
  }
  const source = JSON.parse(fs.readFileSync(process.env.ADAD_DATASET, 'utf8'))
  if (!Array.isArray(source) || source.length !== 30 ||
      new Set(source.map(car => car.id)).size !== 30) {
    throw new Error('O dataset deve conter 30 carros com id distintos.')
  }
  if (db.carros.countDocuments({}) !== 0) {
    throw new Error('carros nao esta vazia; nao repetir a importacao.')
  }
  const numberFields = ['id', 'ano', 'potencia_cv', 'preco_eur']
  const documents = source.map(car => {
    const document = { ...car, _id: new ObjectId() }
    for (const field of numberFields) {
      const minimum = field === 'preco_eur' ? 0 : 1
      if (!Number.isInteger(car[field]) || car[field] < minimum ||
          car[field] > 2147483647) {
        throw new Error('Numero invalido no campo ' + field)
      }
      document[field] = NumberInt(car[field])
    }
    return document
  })
  const ids = documents.map(car => car._id)
  try {
    db.carros.insertMany(documents, { ordered: true })
    if (db.carros.countDocuments({}) !== source.length) {
      throw new Error('Contagem inesperada depois da importacao.')
    }
    for (const original of source) {
      const stored = db.carros.findOne({ id: original.id })
      for (const field of Object.keys(original)) {
        const value = numberFields.includes(field)
          ? Number(stored[field]) : stored[field]
        if (value !== original[field]) {
          throw new Error('Campo diferente do original: ' + field)
        }
      }
    }
    print('Importacao concluida: 30 carros verificados.')
  } catch (error) {
    db.carros.deleteMany({ _id: { $in: ids } })
    throw error
  }
}
```

O JSON é lido em UTF-8 para preservar acentos. Os id originais são mantidos e são gerados novos _id. Os números são convertidos explicitamente para inteiros BSON.

Se a inserção ou a verificação falhar, o catch tenta remover apenas os documentos deste lote. Não há escrita no JSON original. Não voltar a importar para reiniciar o programa.

**Confirmar no mongosh:**

```
db.carros.countDocuments({})
db.users.countDocuments({})
db.reviews.countDocuments({})
db.carros.find().sort({ id: 1 }).limit(3)
```

Numa preparação nova, esperar 30, 0 e 0; os primeiros carros são Toyota Corolla, BMW 320d e Tesla Model 3. Os ObjectId variam de instalação para instalação. As listas de utilizadores, reviews e rankings podem estar vazias até serem criados dados de demonstração.

## 7. Iniciar o backend e testar a primeira resposta

Manter A, B, C e D abertos. Usar uma janela PowerShell na pasta que contém package.json; esta será a janela do backend.

Se as dependências ainda não tiverem sido instaladas nesta cópia, executar primeiro `npm.cmd ci`. Depois:

```
$env:MONGODB_URI = 'mongodb://localhost:27020'
$env:MONGODB_DB = 'project'
npm.cmd start
```

Estas variáveis só são definidas nesta sessão. O programa espera pela ligação ao MongoDB antes de iniciar HTTP. Esperar mensagens semelhantes a:

```
MongoDB ligado à base project
Servidor disponível em http://localhost:3000
```

Manter a janela aberta. No navegador:

```
http://localhost:3000/
http://localhost:3000/carros
http://localhost:3000/carros?page=2&limit=10
```

O primeiro endereço devolve `Backend ADAD a funcionar!`. O terceiro devolve os carros com id de 11 a 20, numa base recém-importada. A resposta de lista é `{ data, pagination }`; pagination contém page, limit, total e totalPages.

O servidor usa apenas localhost, porta 3000. A ligação à base usa o router, porta 27020, e não o shard da porta 27017. Não publicar esta configuração académica sem autenticação na Internet.

## 8. Arranque diário, depois de desligar ou reiniciar o computador

1. Verificar as portas conforme a secção 3. Não iniciar componentes que já estejam ativos.
2. Se estiverem parados, repetir apenas os blocos PowerShell dos terminais A, B, C e D da secção 4, usando os mesmos caminhos de dados.
3. Não repetir `rs.initiate` nem a configuração e importação das secções 5 e 6: a configuração e os dados já estão guardados.
4. Confirmar a ligação e a contagem num terminal de administração:
```
mongosh 'mongodb://localhost:27020/project' --quiet --eval "db.carros.countDocuments({})"
```

1. Na pasta do backend, executar os três comandos da secção 7 e abrir o navegador ou o Postman.  

Não é necessário repetir `npm ci` em cada arranque. Se apenas se alterar o código, guardar e reiniciar só o backend com Ctrl+C seguido de `npm.cmd start`. Não existe Nodemon instalado nesta versão.
## 9. Consultar no Compass e testar no Postman

### Compass

Abrir o Compass, criar uma ligação com `mongodb://localhost:27020/project` e clicar em Connect. Abrir `project > carros > Documents` para consultar os documentos. Em Indexes, verificar os índices de users e reviews. Alterar ou remover documentos no Compass altera a base de dados; não altera o JSON original.

### Postman

Abrir a aplicação desktop. É possível enviar pedidos no cliente local sem iniciar sessão. Criar um pedido HTTP, escolher o método, introduzir o URL e clicar em Send.

| Método e caminho após http://localhost:3000 | Resultado esperado |
| --- | --- |
| GET / | 200; mensagem de funcionamento |
| GET /carros?page=2&limit=10 | 200; dez carros e total 30 na base inicial |
| GET /carros?page=4&limit=10 | 200; lista vazia na base inicial |
| GET /carros?limit=21 | 400; mensagem em error |
| GET /users | 200; lista inicialmente vazia |
| GET /carros/top/10 | 200; lista vazia enquanto não houver reviews |
| GET /rota-inexistente | 404 |

Para POST e PUT, enviar Body > raw > JSON, com Content-Type: application/json. Os corpos estão na referência da API abaixo.

Pode importar-se `ADAD.postman_collection.json`, incluído ao lado do README, para ter pedidos preenchidos; o ficheiro é uma conveniência, não é necessário para iniciar o servidor nem para escrever pedidos manualmente.

Fluxo de demonstração: criar um carro e um utilizador, guardar os _id devolvidos, criar uma review desse par, consultar a média/top3/rankings e, no fim, remover apenas os documentos de demonstração. Na coleção Postman, os pedidos de criação simples preenchem automaticamente carId e userId. Não trocar esses valores por IDs de carros originais antes de executar DELETE.

## 10. Parar o projeto e resolver problemas de arranque

### Paragem normal com janelas visíveis

Deixar terminar os pedidos em curso. Parar o backend com Ctrl+C na respetiva janela. Depois parar o router D, os shards B e C e o config server A, usando Ctrl+C e aguardando a conclusão de cada processo.

### Componentes MongoDB que estejam em segundo plano

Parar primeiro o backend e fechar as ligações do Compass. No PowerShell, pedir a paragem dos componentes deste projeto, um comando de cada vez, aguardando a conclusão:

```
$parar = "db.getSiblingDB('admin').shutdownServer({ force: true })"
mongosh --quiet --host localhost --port 27020 --eval $parar
mongosh --quiet --host localhost --port 27018 --eval $parar
mongosh --quiet --host localhost --port 27017 --eval $parar
mongosh --quiet --host localhost --port 27019 --eval $parar
```

`force: true` permite terminar os primários dos conjuntos de um único membro utilizados neste projeto, sem esperar uma passagem para outro membro. Não executar durante escritas ou testes. O comando encerra o processo MongoDB sem apagar os ficheiros de dados.

Pode surgir uma mensagem de ligação encerrada porque o servidor acabou de terminar. Confirmar novamente as portas pela secção 3; se já não aparecerem linhas LISTENING nessas portas, os processos terminaram.

### Problemas frequentes

| Sintoma | O que verificar |
| --- | --- |
| Node/npm/mongosh não reconhecido | Instalação e PATH; fechar e reabrir PowerShell/VS Code |
| npm.ps1 bloqueado | Usar npm.cmd; não é necessário mudar a política de execução |
| EADDRINUSE / Address already in use | Porta já ocupada; verificar processos e janelas antes de repetir o arranque |
| Now exiting / exitCode 100 no mongod | Erro de arranque; ler as mensagens anteriores. Verificar porta ocupada, pasta inexistente ou pasta já aberta por outra instância |
| ECONNREFUSED / seleção de servidor expirou | Confirmar os quatro componentes e a porta do router 27020 |
| Pasta de dados bloqueada | Pode já haver uma instância a usá-la; não apagar WiredTiger, journal ou ficheiros de bloqueio |
| AlreadyInitialized / NamespaceExists | A configuração já foi feita; não repetir rs.initiate nem apagar coleções para recomeçar |
| Código MongoDB 121 | Documento fora das regras de validação |
| Código MongoDB 11000 | Chave duplicada, por exemplo uma segunda review do mesmo par |
| JSON aparece em vez de uma página gráfica | A API devolve JSON. Abre o frontend em http://localhost:5050 |
| Código alterado mas resposta antiga | Guardar e reiniciar só o backend; verificar se se abriu a cópia correta |

Se mongosh estiver instalado mas não for reconhecido, o executável habitual da instalação por utilizador pode ser usado diretamente:

```
& "$env:LOCALAPPDATA\Programs\mongosh\mongosh.exe" --version
```

Substituir `mongosh` por esse executável nos comandos anteriores, ou corrigir o PATH da instalação. Se tiver sido instalado noutro local, usar o caminho escolhido no assistente.

## 11. Referência da API completa

Base URL: `http://localhost:3000`. Todas as listas aceitam page e limit, com limite máximo de 20 por página.

page tem valor por omissão 1 e limit tem valor por omissão 20. Ambos usam notação decimal sem zeros iniciais;

valores vazios, decimais, negativos, repetidos ou fora do intervalo seguro são rejeitados.

O deslocamento `(page - 1) * limit` também tem de ser um inteiro seguro.

Variáveis opcionais do programa: `MONGODB_URI` e `MONGODB_DB`, com os valores padrão indicados na secção 7.

Selecionar outra base não cria automaticamente as suas coleções, índices e zonas: a preparação acima refere-se a project.

### Endpoints obrigatórios

| Método | Caminho | Resultado |
| --- | --- | --- |
| GET | `/carros` | Carros paginados |
| GET | `/users` | Utilizadores paginados |
| POST | `/carros` | Criar um carro ou um array de carros |
| POST | `/users` | Criar um utilizador ou um array de utilizadores |
| GET | `/carros/:id` | Carro completo com `averageScore`, `ratingsCount` e `fiveStarCount` |
| GET | `/users/:id` | Utilizador completo com `top3` de reviews, incluindo os carros |
| DELETE | `/carros/:id` | Remover carro e reviews associadas; resposta 204 sem corpo |
| DELETE | `/users/:id` | Remover utilizador e reviews associadas; resposta 204 sem corpo |
| PUT | `/carros/:id` | Atualizar os nove campos de um carro |
| PUT | `/users/:id` | Atualizar nome e email; manter `_id` e `partitionKey` |
| GET | `/carros/top/:limit` | Top N carros avaliados por média decrescente, com paginação |
| GET | `/carros/ratings/:order` | Ordenar por número de reviews; `asc` ou `desc` |
| GET | `/carros/star` | Carros com reviews de cinco estrelas, por contagem decrescente |
| GET | `/carros/:year` | Carros avaliados no ano indicado por quatro algarismos |
| POST | `/users/:id/review/:dataset_id` | Criar uma review do utilizador para o carro |

As rotas fixas são registadas antes da rota dinâmica. A ambiguidade entre `/:id` e

`/:year` do PDF é resolvida pelo formato: quatro algarismos representam um ano;

24 caracteres hexadecimais representam um ObjectId. Existe ainda o alias explícito

`GET /carros/year/:year`, com o mesmo resultado. Esta abordagem distingue a pesquisa por identificador da pesquisa por ano, mantendo as duas funcionalidades previstas no enunciado.

### Quatro endpoints adicionais implementados

| Caminho GET | Utilidade e parâmetros |
| --- | --- |
| `/carros/marca/:marca` | Pesquisa exata por marca, ignorando maiúsculas/minúsculas |
| `/carros/combustivel/:combustivel` | Selecionar carros por combustível, ignorando maiúsculas/minúsculas |
| `/carros/preco?min=20000&max=40000` | Intervalo inclusivo de preços; indicar pelo menos um limite |
| `/carros/estatisticas` | Por marca: total, preço médio, mínimo e máximo |

Todos são paginados e aceitam `page` e `limit`. A pesquisa por texto é literal:

caracteres especiais são escapados, não constituem expressões regulares do cliente.

Em `preco`, min/max são inteiros não negativos e min não pode exceder max.

### Paginação e critérios de ordenação

Todas as respostas de lista usam `{ data, pagination: { page, limit, total, totalPages } }`.

O limite por página é 20. `top/:limit` aceita N maior que 20, mas cada página continua limitada a 20:

`/carros/top/50?page=2&limit=20`. O total desse endpoint é o tamanho do top efetivamente disponível,

não o total de todos os carros. Carros sem reviews não entram no top nem em star;

entram em ratings com contagem zero. Médias sem avaliações são `null`.

Desempates: top usa contagem de reviews e depois `_id`; star usa média e depois `_id`;

ratings usa `_id`; as listas de carros usam `id` e `_id`. Em top3 do utilizador,

a ordem é score decrescente, data mais recente e `_id`.

Os rankings incluem os campos completos dos carros e as três métricas calculadas.

O ano é o ano da **review**, não o ano do carro. Os limites são de 1 de janeiro UTC

até 1 de janeiro do ano seguinte, excluindo o limite superior. Um carro aparece apenas uma vez,

mesmo com várias reviews nesse ano. As métricas devolvidas continuam a considerar todas as suas reviews.

### Criar e atualizar carros

Enviar `Content-Type: application/json`. Corpo de POST e PUT:

```
{
  "id": 900001,
  "marca": "Teste ADAD",
  "modelo": "Demonstracao",
  "ano": 2026,
  "combustivel": "Gasolina",
  "potencia_cv": 100,
  "cor": "Branco",
  "preco_eur": 20000,
  "caixa_velocidades": "Manual"
}
```

Todos os nove campos são obrigatórios. Texto é aparado e deve ter entre 1 e 200 caracteres.

Os campos numéricos são inteiros positivos até 2147483647, exceto preço que pode ser zero.

O `id` do dataset é preservado; a identidade das rotas é o `_id` gerado no servidor.

Não existe uma restrição de unicidade adicional para o id numérico.

PUT exige os campos de negócio completos e não aceita alteração de `_id` nem campos extra.

### Criar e atualizar utilizadores

```
{ "nome": "Aluno de teste", "email": "aluno@example.invalid" }
```

Nome: 1 a 200 caracteres. Email: até 254 caracteres, convertido para minúsculas,

com validação sintática simples. Não é uma verificação de existência da caixa de email.

Não há unicidade global de email nem autenticação nesta etapa.

Na criação, a API gera o ObjectId e calcula partitionKey pela paridade do último algarismo hexadecimal.

Não enviar `_id` ou `partitionKey`. O PUT exige nome e email e preserva a chave de fragmentação.

### Criações múltiplas e formato da resposta

POST /carros e POST /users aceitam um objeto ou um array entre 1 e 100 objetos.

A validação de todos é feita antes da inserção, seguida de uma transação para o lote.

Não há inserção parcial de um lote rejeitado.

Resposta 201: `{ "data": documento }` para objeto e `{ "data": [documentos] }` para array.

### Reviews

```
{ "score": 5, "comentario": "Boa relacao entre preco e equipamento." }
```

score é inteiro de 1 a 5. comentario é opcional; se enviado deve ter entre 1 e 2000 caracteres após aparar.

`_id`, `userId`, `carroId` e data são atribuídos pelo servidor. A data é uma data BSON UTC.

O utilizador e o carro devem existir. O índice único userId/carroId impede uma segunda review do mesmo par.

A API não disponibiliza um endpoint de edição de reviews. Repetir o POST para o mesmo par utilizador/carro devolve 409.

Resposta 201: documento da review, sem envelope data.

### Erros HTTP e regras de remoção

| Estado | Situação |
| --- | --- |
| 200 | Leitura/atualização concluída |
| 201 | Documento(s) criado(s) |
| 204 | Remoção concluída; sem corpo |
| 400 | JSON, identificador, campos ou parâmetros inválidos; validação MongoDB 121 |
| 404 | Documento ou rota inexistente |
| 409 | Review repetida; índice MongoDB 11000 |
| 413 | Corpo superior a 1 MB |
| 500 | Erro interno; detalhes apenas na consola |

Todos os erros devolvem `{ "error": "mensagem" }`. As remoções de utilizador/carro e das respetivas

reviews são executadas na mesma transação. A API verifica referências ao criar reviews.

O MongoDB não impõe chaves estrangeiras: escritas diretas no Compass podem violar estas relações.

Operações concorrentes de criação de review e remoção do mesmo pai exigem cuidados adicionais de

concorrência numa evolução para produção; as transações aqui não substituem uma restrição de chave estrangeira.

### Consultas MongoDB

- `find`, `sort`, `skip` e `limit` implementam listas paginadas.
- `$lookup` junta reviews a carros; `$avg`, `$size` e `$filter` calculam média, contagem e cinco estrelas.
- `$match` seleciona carros avaliados e intervalos de datas; `$sort` ordena os rankings.
- `$facet` devolve a página e a contagem no mesmo pipeline.
- `$group` calcula os preços agregados por marca.
- `withTransaction` agrupa escritas e limpeza de referências com commit ou abort.
### Organização do código

`application.js` configura JSON, routers, 404 e erros. `app.js` gere a ligação e inicia HTTP.

`db/config.js` exporta db, cliente, ligação, fecho e transações.

`lib/http.js` reúne paginação, ObjectId, listas e erros. `lib/validation.js` valida os corpos e filtros.

As rotas de carros e utilizadores ficam em `routes`.

### Verificação e Postman

Foi executada uma bateria de 72 pedidos HTTP numa base `adad_api_test_*`, criada com as mesmas

validações de project e removida no fim. Cobriu criação simples/múltipla, rejeição sem inserção parcial,

paginação, campos inválidos, referências inexistentes, review repetida, médias, top3, rankings,

filtros, ano UTC, PUT, cascatas, JSON inválido e 404.

Estes resultados correspondem à validação técnica da aplicação durante o desenvolvimento.

O script `npm test` mantém o marcador criado por `npm init` e não executa esta bateria de pedidos HTTP.

Importar `ADAD.postman_collection.json` no Postman para ver pedidos de exemplo.

Os pedidos de criação simples guardam carId e userId em variáveis da coleção, para os pedidos seguintes.

Para preservar o dataset original, utilizar apenas os IDs dos documentos de demonstração nos pedidos DELETE.

A execução dos exemplos deve respeitar as dependências entre os pedidos:

primeiro criar o carro e o utilizador de demonstração, depois criar a review, consultar e só no fim remover.
