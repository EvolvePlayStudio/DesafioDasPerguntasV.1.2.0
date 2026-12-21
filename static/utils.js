export const APP_VERSION = '1.8.9';
export const pontuacaoTemaPadraoVisitantes = 0; // Aqui era 1800 na versão antiga
export const dificuldadesOrdenadas = ['Fácil', 'Médio', 'Difícil', 'Extremo'];
export const temas_disponiveis = ["Artes", "Astronomia", "Biologia", "Esportes", "Filosofia", "Física", "Geografia", "História", "Mídia", "Música", "Química", "Variedades"];
export const idsReservados = [4, 6, 16];
// O 2 primeiros ids de visitante são de desktop e o segundo é de mobile
export const idsVisitantesReservados = ['e6631e27-9b9c-4f13-a336-a3353b1bd1fe', 'e65a4824-cafe-4449-8ff5-b995b32f9d61', 'd103db0e-cd5d-4743-a67c-2cdf0f282892'];
export const simbolosTemas = {Artes: "🎨", Astronomia: "🪐", Biologia: "🧬", Esportes: "⚽",
Filosofia: "🦉", Física: "⚛️", Geografia: "🌍", História: "📜", Mídia: "📺", Música: "🎵", Química: "🧪", Variedades: "🎲"}
export const simbolosRankings = {Iniciante: "🌱", Aprendiz: "🧩", Estudante: "🎓", Sábio: "🧙‍♂️", Lenda: "🌟"}
export const coresDificuldade = {
  fácil: "lime",
  médio: "yellow",
  difícil: "red",
  extremo: "#3e16d1"
};
export const maxEnergiaVisitantes = 25;

let idUsuario;
let idVisitante;
let MODO_VISITANTE;

function atualizarVariaveis() {
  idUsuario = localStorage.getItem("id_usuario");
  idVisitante = localStorage.getItem("id_visitante");
  MODO_VISITANTE = localStorage.getItem("modoVisitante") === "true";
}

export function atualizarAnuncios(containerEsq, containerDir, logotipoAnuncioEsq, logotipoAnuncioDir, tema_atual, dadosAnuncios, historicoExibicao={}) {
  atualizarVariaveis();
  
  const aplicarAnuncio = (container, produto) => {
      if (!container || !produto) return;

      const logotipo = container.querySelector('.img-logotipo');
      const containerBadges = container.querySelector('.container-badges');
      const bFrete = container.querySelector('#badge-frete-gratis');
      const bDesconto = container.querySelector('#badge-desconto');
      const imgProduto = container.querySelector('.img-produto');
      const descricaoProduto = container.querySelector('p');

      // Verifica se a oferta não expirou (como planejamos)
      const agoraSP = new Date(new Date().toLocaleString("en-US", {timeZone: "America/Sao_Paulo"}));
      const expira = produto.oferta_expira_em ? new Date(produto.oferta_expira_em) : null;
      const isValido = expira && agoraSP < expira;
      if (isValido) {
        // Lógica Frete
        if (produto.frete_gratis) bFrete.style.display = 'block';
        else bFrete.style.display = 'none';

        // Lógica Desconto
        if (produto.desconto > 0) {
          bDesconto.style.display = 'block';
          bDesconto.textContent = `-${produto.desconto}%`;
        }
        else {
          bDesconto.style.display = 'none';
        }
        
        if (produto.frete_gratis || produto.desconto) {
          containerBadges.style.display = 'flex';
          if (produto.frete_gratis) bFrete.style.display = 'block';
          if (produto.desconto) bDesconto.style.display = 'block';
          logotipo.style.marginTop = '0.1rem';
          logotipo.style.setProperty('margin-bottom', '0.6rem', 'important');
          imgProduto.style.marginTop = '0.45rem'; // Talvez só precise do margin-bottom do logotipo
          descricaoProduto.style.marginTop = '0.45rem';
        }
        else {
          containerBadges.style.display = 'none';
          logotipo.style.marginTop = '0.2rem';
          logotipo.style.setProperty('margin-bottom', '1.2rem', 'important');
          descricaoProduto.style.marginTop = '1.2rem';
        }
        
      }
      else {
        if (bFrete) bFrete.style.display = 'none';
        if (bDesconto) bDesconto.style.display = 'none';
        containerBadges.style.display = 'none';
        logotipo.style.marginTop = '0.2rem';
        logotipo.style.setProperty('margin-bottom', '1.2rem', 'important');
        descricaoProduto.style.marginTop = '1.2rem';
      }

      container.style.visibility = 'visible';
      container.style.pointerEvents = 'auto';
      const link = container.querySelector('a');
      link.href = produto.link;
      link.setAttribute('data-id-anuncio', produto.id);
      link.setAttribute('data-provedor-anuncio', produto.provedor);
      link.setAttribute('data-tipo-midia-anuncio', produto.tipo_midia);
      container.querySelector('.img-produto').src = produto.imagem;
      container.querySelector('p').textContent = produto.descricao || produto.nome;
  
      if (historicoExibicao[produto.id] === 1) {
        registrarInteracaoAnuncio(link, "Impressão", tema_atual);
      }      
  };
  
  // Retorna a fonte da imagem de logotipo
  const gerarLogotipo = (logotipo, provedor) => {
    logotipo.classList.remove('amazon', 'mercado-livre');
    const provedorForm = provedor ? provedor.toLowerCase().trim() : provedor;
    if (provedorForm === 'amazon') {
      logotipo.src = 'https://upload.wikimedia.org/wikipedia/commons/a/a9/Amazon_logo.svg';
      logotipo.classList.add('amazon');
    } 
    if (provedorForm === 'mercado livre') {
      logotipo.src = 'https://github.com/EvolvePlayStudio/assets-quiz/blob/main/logotipoMercadoLivre02.png?raw=true';
      logotipo.classList.add('mercado-livre');
    } 
  };
  
  try {
    if (logotipoAnuncioEsq) logotipoAnuncioEsq.src = '';
    if (logotipoAnuncioDir) logotipoAnuncioDir.src = '';

    if (!dadosAnuncios[tema_atual]) {
      if (containerEsq) {
        containerEsq.style.visibility = 'hidden';
        containerEsq.style.pointerEvents = 'none';
      }
      if (containerDir) {
        containerDir.style.visibility = 'hidden';
        containerDir.style.pointerEvents = 'none';
      }
      return historicoExibicao;
    }

    const dadosTema = dadosAnuncios[tema_atual];
    const anunciosGenericos = dadosAnuncios['Nenhum'];
    const isUserAdmin = MODO_VISITANTE ? false : idsReservados.includes(parseInt(idUsuario));

    const prepararListaPriorizada = (provedor, listaAnunciosNoTema) => {
      if (!listaAnunciosNoTema[provedor]){
        if (!anunciosGenericos[provedor]) {
          return [];
        }
        else {
          listaAnunciosNoTema[provedor] = [];
        }
      }
      
      // Anúncios genéricos (redireciona para páginas com vários produtos)
      const agoraSP = new Date(new Date().toLocaleString("en-US", {timeZone: "America/Sao_Paulo"}));
      if (anunciosGenericos[provedor]) {
        anunciosGenericos[provedor].forEach(a => {
        /*
        const sorteio = Math.random();
        if (sorteio >= 0.3) listaAnunciosNoTema[provedor].push(a);*/
        const expira = a.oferta_expira_em ? new Date(a.oferta_expira_em) : null;
        const isValido = expira && agoraSP < expira;
        if (isValido) listaAnunciosNoTema[provedor].push(a);
      })
      }
      return listaAnunciosNoTema[provedor]
      .filter(a => {
        if (isUserAdmin) return true;
        if (MODO_VISITANTE) return a.disponivel_visitantes === true;
          return a.disponivel_usuarios === true;
      })
      .map(a => {
        if (!historicoExibicao[a.id]) historicoExibicao[a.id] = 0;
            
        let prioridade = 1000 - (historicoExibicao[a.id] * 10);
            
        // Bônus de Admin para anúncios em teste (ambos false)
        const isAnuncioTeste = !a.disponivel_visitantes && !a.disponivel_usuarios;
        if (isUserAdmin && isAnuncioTeste && historicoExibicao[a.id] === 0) {
          prioridade += 5000;
        }

        const ruidoRandomico = Math.random() * 5; 
        return { ...a, _score: prioridade + ruidoRandomico };
      })
      .sort((a, b) => b._score - a._score);
    };

    let listaAmazon = prepararListaPriorizada('Amazon', dadosTema);
    let listaML = prepararListaPriorizada('Mercado Livre', dadosTema);
    
    let produtoEsq, produtoDir;
    // Esconde banners se não há anúncios para exibir
    if (listaAmazon.length === 0 && listaML.length === 0) {
      [containerEsq, containerDir].forEach(c => { if(c) c.style.visibility = 'hidden'; c.style.pointerEvents = 'none'});
      return;
    }

    // Se tiver anúncios da Amazon e Mercado Livre
    if (listaAmazon.length > 0 && listaML.length > 0) {
      produtoEsq = listaAmazon[0];
      produtoDir = listaML[0];
    }
    // Se tiver só anúncios da Amazon
    else if (listaAmazon.length > 0) {
      produtoEsq = listaAmazon[0];
      produtoDir = (listaAmazon.length > 1) ? listaAmazon[1] : listaAmazon[0];
    }
    // Se tiver só anúncios do Mercado Livre
    else if (listaML.length > 0) {
      produtoEsq = listaML[0];
      produtoDir = (listaML.length > 1) ? listaML[1] : listaML[0];
    }
    // Renderiza os anúncios e registra impressão ocorrida na base de dados
    if (produtoEsq) {
      gerarLogotipo(logotipoAnuncioEsq, produtoEsq.provedor);
      historicoExibicao[produtoEsq.id]++;
      aplicarAnuncio(containerEsq, produtoEsq);
    }
    if (produtoDir && produtoDir.id !== produtoEsq.id) {
      gerarLogotipo(logotipoAnuncioDir, produtoDir.provedor);
      historicoExibicao[produtoDir.id]++;
      aplicarAnuncio(containerDir, produtoDir);
    }
  }
  catch (error) {
    console.error("Erro na rotação inteligente de anúncios: ", error);
  }
  return historicoExibicao;
}

// Função abaixo não é mais utilizada na tela de quiz, talvez seja removida futuramente
export function detectarModoTela() {
  // Identifica se o usuário us modo site para computador
  const largura = window.innerWidth;
  const touch = navigator.maxTouchPoints > 0;

  if (touch && largura >= 980) return "mobile_desktop_mode";
  if (touch && largura < 980) return "mobile_normal";
  if (!touch) return "desktop";
}

export function deveEncerrarQuiz(perguntas_por_dificuldade, MODO_VISITANTE_ANTIGO=null, iniciandoQuiz=true) {
  // ATENÇÃO, APAGAR PARÂMETRO ACIMA QUE NÃO É UTILIZADO DEPOIS QUE REMOVER DE TODAS AS FUNÇÕES EM QUIZ.JS E HOME.JS
  const MODO_TESTE = sessionStorage.getItem('modo_teste') === 'true';
  if (MODO_TESTE || idsReservados.includes(idUsuario)) return false;
  const tema = localStorage.getItem("tema_atual");
  const MODO_VISITANTE = localStorage.getItem("modoVisitante") === 'true';
  const infoRanking = obterInfoRankingAtual(tema, MODO_VISITANTE)
  const ranking = infoRanking.ranking;

  const qtdFacil = perguntas_por_dificuldade["Fácil"]?.length ?? 0;
  const qtdMedio = perguntas_por_dificuldade["Médio"]?.length ?? 0;
  const qtdDificil = perguntas_por_dificuldade["Difícil"]?.length ?? 0;
  const qtdExtremo = perguntas_por_dificuldade["Extremo"]?.length ?? 0;
  const qtdTotal = qtdFacil + qtdMedio + qtdDificil + qtdExtremo;

  if (!MODO_VISITANTE) {
    const apenasFaceis = qtdMedio === 0 && (qtdDificil === 0 || !infoRanking.pode_receber_dificil) && (qtdExtremo === 0 || !infoRanking.pode_receber_extremo);
    const apenasMedias = qtdFacil === 0 && (qtdDificil === 0 || !infoRanking.pode_receber_dificil) && (qtdExtremo === 0 || !infoRanking.pode_receber_extremo);
    const apenasDificeis = qtdFacil === 0 && qtdMedio === 0 && (qtdExtremo === 0 || !infoRanking.pode_receber_extremo);
    const apenasExtremas = qtdFacil === 0 && qtdMedio === 0 && (qtdDificil === 0 || !infoRanking.pode_receber_dificil);
    const apenasDificeisOuExtremas = qtdFacil === 0 && qtdMedio === 0;
    const apenas_1_nivel = apenasFaceis || apenasMedias || apenasDificeis || apenasExtremas;

    // Não permite prosseguir se houver apenas 1 nível de dificuldade (permite quando o quiz está no fim ainda)
    if (apenas_1_nivel && (iniciandoQuiz || qtdTotal > 3)) return true;
    
    if (iniciandoQuiz) {
      // Encerra se só houverem fáceis e extremas
      if (qtdMedio === 0 && qtdDificil === 0) return true;

      // 🧑‍🎓 INICIANTE E APRENDIZ: encerra se só houverem difíceis e extremas
      if (["Aprendiz", "Iniciante"].includes(ranking) && apenasDificeisOuExtremas) return true;

      // 🔥 SÁBIO E LENDA: encerra se só houverem fáceis e médias
      if (["Sábio", "Lenda"].includes(ranking) && qtdDificil === 0 && qtdExtremo === 0) return true;
    }
  }
  else {
    if (ranking === 'Iniciante' && qtdFacil === 0 && qtdMedio === 0 && qtdDificil === 0) {
      return true;
    };
  }
  return false;
}

export async function fetchAutenticado(url, options = {}) {
  const config = {
    method: options.method || "GET",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {})
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {})
  };

  const response = await fetch(url, config);

  if (response.status === 401) {
    localStorage.setItem("auth_message", "Sessão expirada");
    window.location.href = "/login";
  }

  // 🚧 Site em manutenção
  if (response.status === 503) {
    localStorage.setItem("auth_message", "Site em manutenção, voltaremos dentro de alguns instantes");
    window.location.href = "/login";
    return response;
  }

  return response;
}

// ATENÇÃO: PARAMÊTRO NÃO UTILIZADO AQUI
export function obterInfoRankingAtual(tema=null, MODO_VISITANTE_ANTIGO=null) {
  // Obtém informação de ranking de acordo com pontuação no tema indicado
  const MODO_VISITANTE = localStorage.getItem("modoVisitante") === "true";

  // 2. Busca a string salva no storage
  const chaveStorage = MODO_VISITANTE ? "pontuacoes_visitante" : "pontuacoes_usuario";
  const brutoPontuacoes = localStorage.getItem(chaveStorage);
  
  // 🛡️ BLINDAGEM CRUCIAL: Se for null/undefined, força um objeto vazio {}
  let pontuacoes_jogador = {};
  if (brutoPontuacoes) {
    try {
      pontuacoes_jogador = JSON.parse(brutoPontuacoes) || {};
    } catch (e) {
      pontuacoes_jogador = {};
    }
  }

  if (!tema) { 
    tema = localStorage.getItem("tema_atual"); 
  }
  
  const pontuacao_no_tema = pontuacoes_jogador[tema] || 0;
  const regras_pontuacao = JSON.parse(localStorage.getItem("regras_pontuacao")) || [];

  const info_ranking_atual = regras_pontuacao.find(regra =>
    pontuacao_no_tema >= regra.pontos_minimos && pontuacao_no_tema <= regra.pontos_maximos
  );

  return info_ranking_atual || (regras_pontuacao.length > 0 ? regras_pontuacao[0] : null);
}

export function obterPerguntasDisponiveis(perguntas_por_dificuldade) {
  // Analisa as dificuldades disponíveis de acordo com o ranking atual do usuário
  const dificuldades_disponiveis = obterDificuldadesDisponiveis()
  
  // Identifica as perguntas disponíveis para o usuário de acordo com as dificuldades disponíveis
  const perguntas_filtradas = {}
  dificuldades_disponiveis.forEach(dif => {
    if (Array.isArray(perguntas_por_dificuldade[dif]) &&
    perguntas_por_dificuldade[dif].length > 0) {
    perguntas_filtradas[dif] = perguntas_por_dificuldade[dif];
    }
  });
  return perguntas_filtradas
}

export function obterDificuldadesDisponiveis(tema=null, MODO_VISITANTE=null) {
  // Obtém a informação de ranking atual do usuário
  const info_ranking_atual = obterInfoRankingAtual();
  const ranking = info_ranking_atual.ranking;

  // Define as dificuldades de perguntas disponíveis de acordo com o ranking atual
  const dificuldades_disponiveis = ['Fácil'];
  if (MODO_VISITANTE) {
    dificuldades_disponiveis.push('Médio');
    dificuldades_disponiveis.push('Difícil');
    if (ranking === 'Aprendiz') {
      dificuldades_disponiveis.push('Extremo');
    }
  }
  else {
    if (info_ranking_atual.pode_receber_medio) dificuldades_disponiveis.push('Médio');
    if (info_ranking_atual.pode_receber_dificil) dificuldades_disponiveis.push('Difícil');
    if (info_ranking_atual.pode_receber_extremo) dificuldades_disponiveis.push('Extremo');
  }
  return dificuldades_disponiveis
}

export function exibirMensagem(label, texto, cor, temporaria=true, remover_display=false, tipo_display='', tempo_ativa=10000) {
  label.style.display = tipo_display;
  label.style.color = cor;
  label.textContent = texto;
  label.style.opacity = 1;
  if (temporaria) {
    setTimeout(() => {
        label.style.opacity = 0
        if (remover_display) {
          label.style.display = 'none'
        }
      }, tempo_ativa)
  }
}

export async function registrarInteracaoAnuncio(linkElement, tipoInteracao, temaAtual='Nenhum') {
  atualizarVariaveis();
  // Se for admin em modo visitante, não registra nada a interação
  if (MODO_VISITANTE && idsVisitantesReservados.includes(idVisitante)
  || !MODO_VISITANTE && idsReservados.includes(Number(idUsuario)) && tipoInteracao === 'Impressão') return;

  const idAnuncioSorteado = linkElement.getAttribute('data-id-anuncio');
  const provedorAnuncioSorteado = linkElement.getAttribute('data-provedor-anuncio');
  const tipoMidiaAnuncioSorteado = linkElement.getAttribute('data-tipo-midia-anuncio');

  const dados = {
    modo_visitante: MODO_VISITANTE,
    id_anuncio: idAnuncioSorteado,
    id_usuario: idUsuario,
    id_visitante: idVisitante,
    tema_quiz: temaAtual,
    provedor: provedorAnuncioSorteado,
    tipo_midia: tipoMidiaAnuncioSorteado,
    tipo_interacao: tipoInteracao // 'clique' ou 'impressao'
  };

  // Envia para o Flask sem travar a navegação
  fetch('/registrar_interacao_anuncio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
  }).catch(err => console.error('Erro ao registrar clique em anúncio:', err));
}

export function sincronizarPontuacoesVisitante(PONTUACAO_INICIAL) {
  let pontuacoes = {};

  try {
    pontuacoes = JSON.parse(localStorage.getItem("pontuacoes_visitante")) || {};
  }
  catch {
    pontuacoes = {};
  }

  const pontuacoesAtualizadas = {};

  // Adiciona temas válidos (mantendo pontuação existente)
  temas_disponiveis.forEach(tema => {
    pontuacoesAtualizadas[tema] =
      typeof pontuacoes[tema] === "number" ? pontuacoes[tema] : PONTUACAO_INICIAL;
  });

  // Sobrescreve removendo temas antigos automaticamente
  localStorage.setItem("pontuacoes_visitante", JSON.stringify(pontuacoesAtualizadas));
}

export function slugify(texto) {
  if (!texto) return "";

  return texto
    .normalize("NFD")                    // separa acentos
    .replace(/[\u0300-\u036f]/g, "")     // remove acentos
    .toLowerCase()                       // minúsculo
    .trim()                              // remove espaços externos
    .replace(/[^a-z0-9\s-]/g, "")        // remove caracteres inválidos
    .replace(/\s+/g, "-")                // espaços → hífen
    .replace(/-+/g, "-");                // remove hífens duplicados
}

// Verifica se a versão do app no localStorage do usuário é compatível com a atual
export function validateAppVersion() {
  if (!localStorage.getItem('app_version')) {
    localStorage.setItem("auth_message", "Sua sessão expirou devido a uma atualização recente do sistema. Por favor, logue novamente");
    window.location.href = '/login';
  }
}

// Funções e variáveis no utilsTemporario
const controleLogs = {};
export const maxPontuacaoTema = 5000;
export const maxPontuacaoTotal = 60000;
export const CATALOGO_CONQUISTAS= [
  // 1. Volume Geral
  { id: "respondidas_bronze", tier: "bronze", titulo: "Primeiros Passos", descricao: "Responda 10 perguntas.", meta: 10 },
  { id: "respondidas_prata", tier: "prata", titulo: "Ritmo Constante", descricao: "Responda 400 perguntas.", meta: 400 },
  { id: "respondidas_ouro", tier: "ouro", titulo: "Veterano do Quiz", descricao: "Responda 1.200 perguntas.", meta: 1200 },

  // 2. Ranking
  { id: "ranking_bronze", tier: "bronze", titulo: "Caminho do Estudante", descricao: "Alcance o ranking Estudante em 1 tema ou Aprendiz em 6.", meta: 6 },
  { id: "ranking_prata", tier: "prata", titulo: "Caminho do Sábio", descricao: "Alcance o ranking Sábio em 1 tema ou Estudante em 6.", meta: 6 },
  { id: "ranking_ouro", tier: "ouro", titulo: "Lenda Viva", descricao: "Alcance o ranking Lenda em 1 tema ou Sábio em 6.", meta: 6 },

  // 3. Pontos — Ciências da Natureza (Astronomia, Biologia, Física, Química)
  { id: "natureza_bronze", tier: "bronze", titulo: "Curioso da Natureza", descricao: "Atinja 4.000 pontos somados em Astronomia, Biologia, Física e Química.", meta: 4000 },
  { id: "natureza_prata", tier: "prata", titulo: "Explorador da Natureza", descricao: "Atinja 8.000 pontos somados em Astronomia, Biologia, Física e Química.", meta: 8000 },
  { id: "natureza_ouro", tier: "ouro", titulo: "Mestre da Natureza", descricao: "Atinja 12.000 pontos somados em Astronomia, Biologia, Física e Química.", meta: 12000 },

  // 4. Pontos — Ciências Humanas (História, Geografia, Filosofia)
  { id: "humanas_bronze", tier: "bronze", titulo: "Aprendiz de Humanas", descricao: "Atinja 3.000 pontos somados em História, Geografia e Filosofia.", meta: 3000 },
  { id: "humanas_prata", tier: "prata", titulo: "Explorador de Humanas", descricao: "Atinja 6.000 pontos somados em História, Geografia e Filosofia.", meta: 6000 },
  { id: "humanas_ouro", tier: "ouro", titulo: "Mestre em Humanas", descricao: "Atinja 9.000 pontos somados em História, Geografia e Filosofia.", meta: 9000 },

  // 5. Pontos — Artes e Cultura (Artes, Música, Mídia)
  { id: "cultura_bronze", tier: "bronze", titulo: "Primeira Cena", descricao: "Atinja 3.000 pontos somados em Artes, Mídia e Música.", meta: 3000 },
  { id: "cultura_prata", tier: "prata", titulo: "Cultura e Expressão", descricao: "Atinja 6.000 pontos somados em Artes, Mídia e Música.", meta: 6000 },
  { id: "cultura_ouro", tier: "ouro", titulo: "Mestre das Artes", descricao: "Atinja 9.000 pontos somados em Artes, Mídia e Música.", meta: 9000 },

  // 6. Pontos — Esportes e Variedades (Esportes, Variedades)
  { id: "variedades_bronze", tier: "bronze", titulo: "Jogo e Cotidiano", descricao: "Atinja 2.000 pontos somados em Esportes e Variedades.", meta: 2000 },
  { id: "variedades_prata", tier: "prata", titulo: "Versátil em Ação", descricao: "Atinja 4.000 pontos somados em Esportes e Variedades.", meta: 4000 },
  { id: "variedades_ouro", tier: "ouro", titulo: "Mestre do Repertório", descricao: "Atinja 6.000 pontos somados em Esportes e Variedades.", meta: 6000 },

  // 7. Acertos em Nível Específico
  { id: "superando_medio", tier: "bronze", titulo: "Superando o Médio", descricao: "Acerte 30 perguntas de nível Médio em qualquer tema.", meta: 30 },
  { id: "superando_dificil", tier: "prata", titulo: "Superando o Difícil", descricao: "Acerte 30 perguntas de nível Difícil em qualquer tema.", meta: 30 },
  { id: "superando_extremo", tier: "ouro", titulo: "Superando o Extremo", descricao: "Acerte 30 perguntas de nível Extremo em qualquer tema.", meta: 30 },

  // 8. Avaliações com Estrelas
  { id: "avaliador_bronze", tier: "bronze", titulo: "Avaliador", descricao: "Avalie 10 perguntas com estrelas.", meta: 10 },
  { id: "avaliador_prata", tier: "prata", titulo: "Crítico Frequente", descricao: "Avalie 100 perguntas com estrelas.", meta: 100 },
  { id: "avaliador_ouro", tier: "ouro", titulo: "Referência da Comunidade", descricao: "Avalie 300 perguntas com estrelas.", meta: 300 },

  // 9. Progresso Total
  { id: "progresso_bronze", tier: "bronze", titulo: "Impulso Inicial", descricao: "Alcance 10% de progresso total (6.000 pts).", meta: 10 },
  { id: "progresso_prata", tier: "prata", titulo: "Base Sólida", descricao: "Alcance 30% de progresso total (18.000 pts).", meta: 30 },
  { id: "progresso_ouro", tier: "ouro", titulo: "Domínio Avançado", descricao: "Alcance 60% de progresso total (36.000 pts).", meta: 60 }
];
export const MEDALHAS_TIER = {bronze: "🥉", prata: "🥈", ouro: "🥇"};
export const PISO_RANKING = {"Aprendiz": 1000, "Estudante": 2000, "Sábio": 3000, "Lenda": 4000};

function isRodandoComoApp() {
  return (
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    navigator.standalone === true ||
    document.referrer.startsWith('android-app://')
  );
}

export function registrarLog(textoLog) {
  const agora = Date.now();
  const ultimoEnvio = controleLogs[textoLog] || 0;

  if (agora - ultimoEnvio < 20000) return;  // Ignora duplo envio em janelas de 20 segundos
  controleLogs[textoLog] = agora;

  fetch('/api/registrar-acesso', {
    method: 'POST',
    keepalive: true,
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      pagina: textoLog,
      id_visitante: idVisitante,
      id_usuario: idUsuario,
      em_app: isRodandoComoApp()
    })
  }).catch(error => console.error("Erro ao registrar acesso:", error));
}

// Funções e variáveis no utilsTemporario2.0
export function tratarMensagemErro(e) {
  const mensagemErro = e instanceof Error 
    ? e.stack || e.message 
    : typeof e === 'object' ? JSON.stringify(e) : String(e);
  return mensagemErro
}
export function isRodandoComoApp() {
  const standaloneMatch = window.matchMedia('(display-mode: standalone)').matches;
  const fullscreenMatch = window.matchMedia('(display-mode: fullscreen)').matches;
  const minimalUiMatch  = window.matchMedia('(display-mode: minimal-ui)').matches;
  const iosStandalone   = navigator.standalone === true; // Safari / iOS
  const androidTwaRef   = document.referrer.startsWith('android-app://');

  return standaloneMatch || fullscreenMatch || minimalUiMatch || iosStandalone || androidTwaRef;
}