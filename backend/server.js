const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");

const app = express();

app.use(express.json());
app.use(cors());

// Servir os ficheiros do frontend
app.use(express.static(path.join(__dirname, "../frontend")));

// Caminho para o db.json dentro da pasta backend
const DB_FILE = path.join(__dirname, "db.json");

function readDB() {
  const vazio = {
    usuarios: [],
    pacientes: [],
    triagens: [],
    consultas: [],
    chamadas: [],
    estoque: []
  };

  if (!fs.existsSync(DB_FILE)) {
    return vazio;
  }

  try {
    const data = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    return { ...vazio, ...data };
  } catch (err) {
    return vazio;
  }
}

function writeDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// ===== LOGIN =====
app.post("/login", (req, res) => {
  const db = readDB();
  const { usuario, senha } = req.body;

  const user = db.usuarios.find(u => u.usuario === usuario && u.senha === senha);

  if (!user) {
    return res.status(401).json({ erro: "Login inválido" });
  }

  res.json(user);
});

// ===== CADASTRAR USUÁRIO =====
app.post("/usuario", (req, res) => {
  const { usuario, senha, tipo } = req.body;

  if (!usuario || !senha || !tipo) {
    return res.status(400).json({ erro: "Preencha todos os campos" });
  }

  const db = readDB();
  const jaExiste = db.usuarios.some(u => u.usuario === usuario);
  
  if (jaExiste) {
    return res.status(400).json({ erro: "Esse usuário já existe" });
  }

  const novo = { id: Date.now(), usuario, senha, tipo };
  db.usuarios.push(novo);
  writeDB(db);

  res.json({ sucesso: true, id: novo.id });
});

// ===== LISTAR USUÁRIOS =====
app.get("/usuarios", (req, res) => {
  const db = readDB();
  const lista = db.usuarios.map(u => ({
    id: u.id,
    usuario: u.usuario,
    tipo: u.tipo
  }));
  res.json(lista);
});

// ===== ATENDIMENTO =====
app.post("/atendimento", (req, res) => {
  const db = readDB();

  const paciente = {
    id: Date.now(),
    nome: req.body.nome,
    cpf: req.body.cpf,
    tipo: req.body.tipo,
    status: "triagem",
    createdAt: new Date()
  };

  db.pacientes.push(paciente);
  writeDB(db);

  res.json(paciente);
});

// ===== LISTAR PACIENTES (Para Triagem) =====
app.get("/pacientes", (req, res) => {
  const db = readDB();
  res.json(db.pacientes || []);
});

// ===== TRIAGEM =====
app.post("/triagem", (req, res) => {
  const db = readDB();
  let risco = req.body.risco;

  if (req.body.temperatura >= 39) {
    risco = "vermelho";
  } else if (req.body.temperatura >= 38) {
    risco = "amarelo";
  } else if (!risco) {
    risco = "verde";
  }

  const triagem = {
    id: Date.now(),
    nome: req.body.nome,
    sintoma: req.body.sintoma,
    temperatura: req.body.temperatura,
    alergia: req.body.alergia,
    observacao: req.body.observacao,
    risco,
    status: "aguardando_medico",
    createdAt: new Date()
  };

  db.triagens.push(triagem);
  writeDB(db);

  res.json(triagem);
});

// ===== LISTAR TRIAGENS (Para o Médico) =====
app.get("/triagens", (req, res) => {
  const db = readDB();
  res.json(db.triagens);
});

// ===== LISTA FIXA DE MEDICAÇÕES =====
app.get("/lista-medicacoes", (req, res) => {
  res.json([
    "Dipirona",
    "Paracetamol",
    "Ibuprofeno",
    "Amoxicilina",
    "Azitromicina",
    "Loratadina",
    "Omeprazol",
    "Buscopan",
    "Dramin",
    "Soro fisiológico"
  ]);
});

// ===== CONSULTA MÉDICA =====
app.post("/consulta", (req, res) => {
  const db = readDB();

  const consulta = {
    id: Date.now(),
    paciente: req.body.paciente,
    diagnostico: req.body.diagnostico,
    medicacao: req.body.medicacao,
    obs: req.body.obs,
    createdAt: new Date()
  };

  db.consultas.push(consulta);
  writeDB(db);

  res.json(consulta);
});

// ===== CHAMAR PACIENTE NA TV =====
app.post("/tv/chamar", (req, res) => {
  const { paciente, localTipo, localNumero } = req.body;

  if (!paciente) {
    return res.status(400).json({ erro: "Informe o paciente" });
  }

  const db = readDB();

  const chamada = {
    id: Date.now(),
    paciente,
    localTipo: localTipo || "GUICHÊ",
    localNumero: localNumero || "--",
    createdAt: new Date()
  };

  if (!db.chamadas) db.chamadas = [];
  db.chamadas.push(chamada);
  writeDB(db);

  res.json(chamada);
});

// ===== TV: ÚLTIMA CHAMADA + HISTÓRICO =====
app.get("/tv/chamada", (req, res) => {
  const db = readDB();
  const chamadas = db.chamadas || [];
  const ordenadas = [...chamadas].reverse();

  res.json({
    chamada: ordenadas[0] || null,
    historico: ordenadas.slice(1, 5)
  });
});

// ===== ALMOXARIFADO: LISTAR ESTOQUE =====
app.get("/estoque", (req, res) => {
  const db = readDB();
  res.json(db.estoque || []);
});

// ===== ALMOXARIFADO: CADASTRAR NOVO ITEM =====
app.post("/estoque", (req, res) => {
  const db = readDB();
  if (!db.estoque) db.estoque = [];

  const novo = {
    id: Date.now(),
    nome: req.body.nome,
    quantidade: Number(req.body.quantidade) || 0,
    unidade: req.body.unidade || "unidades",
    categoria: req.body.categoria || "Geral"
  };

  db.estoque.push(novo);
  writeDB(db);
  res.json({ mensagem: "Medicamento adicionado com sucesso!", medicamento: novo });
});

// ===== ALMOXARIFADO: REPOR / ATUALIZAR ESTOQUE =====
app.patch("/estoque/:id", (req, res) => {
  const db = readDB();
  if (!db.estoque) db.estoque = [];

  const item = db.estoque.find(m => m.id == req.params.id);
  if (!item) return res.status(404).json({ erro: "Item não encontrado" });

  item.quantidade += Number(req.body.quantidade) || 0;
  if (item.quantidade < 0) item.quantidade = 0;

  writeDB(db);
  res.json({ mensagem: "Estoque atualizado!", medicamento: item });
});

// ===== START DO SERVIDOR (Compatível com o Render) =====
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🏥 Hospital Pro rodando na porta ${PORT}`);
});
