import { coresDificuldade, dificuldadesOrdenadas, deveEncerrarQuiz, idsReservados, obterDificuldadesDisponiveis, obterInfoRankingAtual, fetchAutenticado, registrarInteracaoAnuncio, simbolosRankings, idsVisitantesReservados, CATALOGO_CONQUISTAS, MEDALHAS_TIER, maxPontuacaoTotal, maxPontuacaoTema} from "./utils.js"
import { playSound, playKeySound } from "./sound.js"

const id_visitante = localStorage.getItem("id_visitante");
const idUsuario = Number(localStorage.getItem("id_usuario") ?? "0");
const isAdmin = idsReservados.includes(idUsuario) || idsVisitantesReservados.includes(id_visitante);

function registrarLog(textoLog) { // Duplicada em home, pode ir para utils no futuro
  fetch('/api/registrar-acesso', {
    method: 'POST',
    keepalive: true,
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      pagina: textoLog,
      id_visitante: id_visitante,
      id_usuario: idUsuario
    })
  }).catch(error => console.error("Erro ao registrar acesso:", error));
}

function validateAppVersionQuiz() {
  // if (isAdmin) localStorage.removeItem('app_version');
  if (!localStorage.getItem('app_version')) {
    registrarLog('Quiz - Sessão Expirada')
    localStorage.setItem("auth_message", "Sessão expirada");
    window.location.href = '/login';
  }
}

const maxEnergiaParaVisitantes = 25;
const tema_atual = localStorage.getItem("tema_atual");
const MODO_VISITANTE = localStorage.getItem("modoVisitante") === 'true';
let respondidasVisitantesPorDificuldade = JSON.parse(localStorage.getItem('respondidas_visitante_por_dificuldade')) || {};
let energiaNormal = 0;
let bonusRestante = 0;
let acertou = null;
let pontuacoes_jogador;
const avisoBonus = document.getElementById('aviso-bonus-energia');
let estrelasAtuaisSelecionadas = null;
const perguntas_por_dificuldade = JSON.parse(localStorage.getItem("perguntas") ?? "null");

// Variáveis relacionadas às conquistas do usuário
const conquistasDesbloqueadasSet = new Set();
const catalogoPorId = new Map(CATALOGO_CONQUISTAS.map((item) => [item.id, item]));
const filaConquistasTopo = [];
let exibindoConquistaTopo = false;
const DURACAO_TOAST_MS = 8000;

try { // Registra primeiro quiz iniciado caso seja o primeiro login na conta do usuário
  if (!MODO_VISITANTE) {
    let jaTentouAntes = localStorage.getItem('primeiro_quiz_iniciado');
    // if (isAdmin) jaTentouAntes = false;
    if (!jaTentouAntes) {
      fetch('/api/registrar-acesso', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          pagina: `Primeiro quiz iniciado: ${tema_atual}`,
          id_visitante: id_visitante
        })
      })
      localStorage.setItem('primeira_tentativa_inicio_quiz', true)
      localStorage.setItem('primeiro_quiz_iniciado', true)
    }
  } 
} catch (error) {console.error("Erro no bloco de rastreamento:", error)};

if (MODO_VISITANTE === undefined || (!MODO_VISITANTE && idUsuario === 0)) {
  localStorage.setItem("auth_message", "Sessão expirada");
  window.location.href = '/login';
}
if (MODO_VISITANTE) {
  pontuacoes_jogador = JSON.parse(localStorage.getItem("pontuacoes_visitante") ?? "{}");
  if (typeof pontuacoes_jogador[tema_atual] !== "number") { 
    pontuacoes_jogador[tema_atual] = 0;
    localStorage.setItem("pontuacoes_visitante", JSON.stringify(pontuacoes_jogador))
  };
}
else {
  pontuacoes_jogador = JSON.parse(localStorage.getItem("pontuacoes_usuario") ?? "{}");
  validateAppVersionQuiz();
}

function exibirBannerConquista(conquista) {
  filaConquistasTopo.push(conquista);
  if (!exibindoConquistaTopo) {processarProximaConquista()}
}

function processarProximaConquista() {
  const conquista = filaConquistasTopo.shift();
  if (!conquista) {
    exibindoConquistaTopo = false;
    return;
  }

  exibindoConquistaTopo = true;
  const medalha = MEDALHAS_TIER[conquista.tier] || "🏅";
  
  const toast = document.createElement("div");
  toast.style.cssText = `
    position: fixed;
    top: 14px;
    left: 50%;
    transform: translateX(-50%);
    background: #1e2433;
    color: #fff;
    border: 1px solid rgba(253, 216, 53, 0.65);
    border-radius: 10px;
    padding: 0.7rem 1rem;
    max-width: 90vw;
    z-index: 9999;
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
    display: flex;
    align-items: center;
    gap: 0.7rem;
  `;

  const medalhaEl = document.createElement("div");
  medalhaEl.textContent = medalha;
  medalhaEl.style.cssText = `
    font-size: 1.6rem;
    line-height: 1;
    display: flex;
    align-items: center;
    align-self: stretch;
  `;

  const conteudoEl = document.createElement("div");
  conteudoEl.style.cssText = `
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  `;

  const tituloEl = document.createElement("div");
  tituloEl.textContent = `Conquista Desbloqueada: ${conquista.titulo}`;
  tituloEl.style.fontWeight = "700";

  conteudoEl.appendChild(tituloEl);

  if (conquista.descricao) {
    const descEl = document.createElement("div");
    descEl.textContent = conquista.descricao;
    descEl.style.cssText = "font-size: 0.88em; opacity: 0.88; font-weight: 400;";
    conteudoEl.appendChild(descEl);
  }

  toast.appendChild(medalhaEl);
  toast.appendChild(conteudoEl);
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.remove();
    processarProximaConquista();
  }, DURACAO_TOAST_MS);
}
// Ordena os IDs de forma crescente em cada nível de dificuldade (facilita coleta de dados)
// Talvez este trecho seja desnecessário, pois isto já é feito no backend provavelmente
if (perguntas_por_dificuldade && MODO_VISITANTE) {
  Object.keys(perguntas_por_dificuldade).forEach((dificuldade) => {
    if (Array.isArray(perguntas_por_dificuldade[dificuldade])) {
      perguntas_por_dificuldade[dificuldade].sort((a, b) => a.id_pergunta - b.id_pergunta);
    }
  });
}

const regras_pontuacao = JSON.parse(localStorage.getItem("regras_pontuacao") ?? "[]");
const rankings_jogador = JSON.parse(localStorage.getItem("rankings_jogador") ?? "{}");
const modo_jogo        = (localStorage.getItem("modo_jogo") ?? "").toLocaleLowerCase();
let indicePerguntaGlobal = null;
let perguntasNaDificuldadeEscolhida = [];

// Elementos do HTML
const lblRankingAnterior = document.getElementById("ranking-anterior");
const lblProximoRanking = document.getElementById("proximo-ranking")
const alternativasContainer = document.getElementById("alternativas-container");
const resultado = document.getElementById('resultado');
const barra = document.getElementById("barra-progresso");
const respostasAceitas = document.getElementById("respostas-aceitas-box");
const estrelas_avaliacao = document.getElementById("avaliacao");
const estrelas = document.querySelectorAll(".estrela");
const box_comentario = document.getElementById("box-comentario");
const textarea_comentario = document.getElementById("comentario-texto");
const contador_perguntas_restantes = document.getElementById("perguntas-count");
const icone_perguntas_restantes = document.getElementById("perguntas-restantes-icon");
const botaoLikeNota = document.getElementById("avaliacao-positiva");
const botaoDislikeNota = document.getElementById("avaliacao-negativa");

// Outras variáveis
let animacao_concluida = false;
let haPerguntasDisponiveis = false;
let aguardando_proxima = false; // quando estiver aguardando a próximo pergunta
let perguntas_respondidas = [];
if (localStorage.getItem("perguntas_respondidas")) {
  perguntas_respondidas = JSON.parse(localStorage.getItem("perguntas_respondidas"));
}
let pergunta_selecionada;
let regras_jogador; // Nome de variável alterado
let estrelas_iniciais;
let comentario_inicial;
let aprovacao_nota_inicial = null;
let alternativaSelecionada; // guarda a letra selecionada (A, B, C, D)
const letrasAlternativas = ['A', 'B', 'C', 'D'];
let autoChute = false;

// Botões
const btn_enviar = document.getElementById("btn-enviar");
const btn_proxima = document.getElementById("btn-proxima");
const btn_finalizar = document.getElementById("btn-finalizar");
const botoes_enviar_div = document.getElementById("botoes-envio");
const botoes_finalizar_div = document.getElementById("botoes-acao");
const alternativaBtns = Array.from(alternativasContainer.querySelectorAll(".alternativa-btn"));

// Tempos para as alternativas
const sleep = ms => new Promise(res => setTimeout(res, ms));
const PAUSA_ANTES_DA_A              = 500;
const GAP_ENTRE_ALTERNATIVAS        = 380;
const VELOCIDADE_LETRA_ENUNCIADO    = 21;
const VELOCIDADE_LETRA_ALTERNATIVAS = 16; // quanto menor, mais rápido

// Variáveis e funções para contagem de tempo gasto para responder a pergunta
let inicio_pergunta = null;
let tempo_pausado_acumulado = 0;
let inicio_pausa = null;

// Pausa a contagem se o usuário trocar de aba ou bloquear a tela do celular
document.addEventListener("visibilitychange", () => {
  if (inicio_pergunta === null) return;

  if (document.hidden) {
    inicio_pausa = performance.now();
  } else if (inicio_pausa !== null) {
    tempo_pausado_acumulado += performance.now() - inicio_pausa;
    inicio_pausa = null;
  }
});

function iniciarCronometroPergunta() {
  inicio_pergunta = performance.now();
  tempo_pausado_acumulado = 0;
  inicio_pausa = document.hidden ? inicio_pergunta : null;
}

function calcularTempoGasto() {
  if (inicio_pergunta === null) return 0;

  let pausaAtual = 0;
  if (inicio_pausa !== null) {
    pausaAtual = performance.now() - inicio_pausa;
  }

  const decorridoMs = performance.now() - inicio_pergunta - tempo_pausado_acumulado - pausaAtual;
  const segundos = Math.max(0, Math.floor(decorridoMs / 1000));

  // Reseta para impedir que a próxima pergunta herde este valor
  inicio_pergunta = null;
  tempo_pausado_acumulado = 0;
  inicio_pausa = null;

  return segundos;
}

// Seleciona os botões
botaoLikeNota.addEventListener("click", () => {
  const jaAtivo = botaoLikeNota.classList.contains("ativo");
  botaoLikeNota.classList.toggle("ativo", !jaAtivo);
  botaoDislikeNota.classList.remove("ativo");
});

botaoDislikeNota.addEventListener("click", () => {
  const jaAtivo = botaoDislikeNota.classList.contains("ativo");
  botaoDislikeNota.classList.toggle("ativo", !jaAtivo);
  botaoLikeNota.classList.remove("ativo");
});

// --- Funções Auxiliares de Conversão ---
function registrar_5_perguntas_respondidas_microsoft() {
  try {
    window.uetq = window.uetq || [];
    window.uetq.push('event', 'responder_5_perguntas', {});
    sessionStorage.setItem('meta_5_perguntas_enviada', 'true');
  } catch (e) {
    console.warn("[MicrosoftAds] Falha ao enviar conversão 5 perguntas:", e)
  }
}

function registrar_15_perguntas_respondidas_microsoft() {
  try{
    window.uetq = window.uetq || [];
    window.uetq.push('event', 'responder_15_perguntas', {});
    sessionStorage.setItem('meta_15_perguntas_enviada', 'true');
  } catch (e) {
    console.warn("[MicrosoftAds] Falha ao enviar conversão 15 perguntas:", e)
  }
}

function registrar_5_perguntas_respondidas_google() {
  try {
    if (typeof gtag === 'function') {
      gtag('event', 'conversion', {'send_to': 'AW-17529321916/JTBvCKKkoeEbELzz0KZB'});
      sessionStorage.setItem('meta_5_perguntas_enviada', 'true');
    }
  } catch (e) {
    console.warn("[GoogleAds] Falha ao enviar conversão 5 perguntas:", e);
  }
}

function registrar_15_perguntas_respondidas_google() {
  try {
    if (typeof gtag === 'function') {
      gtag('event', 'conversion', {'send_to': 'AW-17529321916/Ydq3CL_hhfcbELzz0KZB'});
      sessionStorage.setItem('meta_15_perguntas_enviada', 'true');
    }
  } catch (e) {
    console.warn("[GoogleAds] Falha ao enviar conversão 15 perguntas:", e);
  }
}

const controladorAnimacaoPontuacao = (() => {
  let animacaoId = null;
  let alvoAtual = null;
  const duracaoAnimacaoMs = 2000;

  // Largada mais controlada e desaceleração suave até o fim
  function suavizarSaida(t) {
    return 1 - Math.pow(1 - t, 2); // easeOutQuad (ou troque por Math.sin((t * Math.PI) / 2) para easeOutSine)
  }

  function obterRegraPorPontuacao(valorPontuacao) {
    let idx = regras_pontuacao.findIndex(
      r => valorPontuacao >= r.pontos_minimos && valorPontuacao <= r.pontos_maximos
    );
    if (idx === -1) {
      idx = valorPontuacao < regras_pontuacao[0].pontos_minimos ? 0 : regras_pontuacao.length - 1;
    }
    return {
      regraAtual: regras_pontuacao[idx],
      regraAnterior: idx > 0 ? regras_pontuacao[idx - 1] : null,
      regraProxima: idx < regras_pontuacao.length - 1 ? regras_pontuacao[idx + 1] : null
    };
  }

  function aplicarEstadoVisual(valorTextoPontuacao, valorBarraPontuacao, incremento, ocultarIncremento) {
    // 1. Atualiza o texto da pontuação (pode ser fixo na entrada ou animado na resposta)
    document.querySelectorAll('[data-ui="pontuacao"]').forEach(el => {
      el.textContent = valorTextoPontuacao;

      if (ocultarIncremento || incremento === 0) {
        el.classList.remove("show-inc");
        el.classList.add("hide-inc");
      } else {
        el.setAttribute("data-inc", incremento > 0 ? `+${incremento}` : `${incremento}`);
        el.setAttribute("data-inc-type", incremento > 0 ? "pos" : "neg");
        el.classList.remove("hide-inc");
        el.classList.add("show-inc");
      }
    });

    // 2. Descobre a faixa de ranking correspondente ao valor da barra neste frame
    const { regraAtual, regraAnterior, regraProxima } = obterRegraPorPontuacao(valorBarraPontuacao);

    // 3. Atualiza ranking atual, anterior e próximo
    rankings_jogador[tema_atual] = regraAtual.ranking;

    const emojiAtual = simbolosRankings[regraAtual.ranking] ?? "";
    document.querySelectorAll('[data-ui="ranking"]').forEach(el => {
      el.textContent = `${emojiAtual} ${regraAtual.ranking}`;
    });

    lblRankingAnterior.textContent = regraAnterior
      ? `${simbolosRankings[regraAnterior.ranking] ?? ""} ${regraAnterior.ranking}`
      : "";
    lblProximoRanking.textContent = regraProxima
      ? `${simbolosRankings[regraProxima.ranking] ?? ""} ${regraProxima.ranking}`
      : "";

    // 4. Ajusta a largura exata da barra de progresso
    const intervalo = regraProxima
      ? regraProxima.pontos_minimos - regraAtual.pontos_minimos
      : regraAtual.pontos_maximos - regraAtual.pontos_minimos;

    const percentual = intervalo > 0
      ? Math.min(100, Math.max(0, ((valorBarraPontuacao - regraAtual.pontos_minimos) / intervalo) * 100))
      : 100;

    barra.style.width = percentual + "%";
  }

  // Usado na abertura da tela: texto já nasce no valor real, mas a barra enche de 0% até a posição atual
  function animarApenasBarra(pontuacaoReal, duracaoMs = duracaoAnimacaoMs) {
    if (animacaoId !== null) {
      cancelAnimationFrame(animacaoId);
      animacaoId = null;
    }

    const pontuacaoFinal = pontuacaoReal || 0;
    alvoAtual = pontuacaoFinal;

    const { regraAtual } = obterRegraPorPontuacao(pontuacaoFinal);
    const pontuacaoInicioBarra = regraAtual.pontos_minimos;

    aplicarEstadoVisual(pontuacaoFinal, pontuacaoInicioBarra, 0, true);

    if (pontuacaoFinal <= pontuacaoInicioBarra) {
      alvoAtual = null;
      return;
    }

    let inicio = null;

    function passo(timestamp) {
      if (inicio === null) inicio = timestamp;
      const decorrido = timestamp - inicio;
      const progressoTempo = Math.min(1, decorrido / duracaoMs);
      const facilidade = suavizarSaida(progressoTempo);

      const valorBarraInterpolado = pontuacaoInicioBarra + (pontuacaoFinal - pontuacaoInicioBarra) * facilidade;
      const terminou = progressoTempo >= 1;

      aplicarEstadoVisual(
        pontuacaoFinal,
        terminou ? pontuacaoFinal : valorBarraInterpolado,
        0,
        true
      );

      if (!terminou) {
        animacaoId = requestAnimationFrame(passo);
      } else {
        animacaoId = null;
        alvoAtual = null;
      }
    }

    animacaoId = requestAnimationFrame(passo);
  }

  // Usado quando o jogador responde uma pergunta: número e barra animam juntos em sincronia
  function animarPontuacaoERanking(pontuacaoInicial, pontuacaoAlvo, duracaoMs = duracaoAnimacaoMs) {
    if (animacaoId !== null) {
      cancelAnimationFrame(animacaoId);
      animacaoId = null;
    }

    alvoAtual = pontuacaoAlvo;
    const incrementoTotal = pontuacaoAlvo - pontuacaoInicial;

    document.querySelectorAll('[data-ui="pontuacao"]').forEach(el => {
      el.setAttribute("data-inc", "");
    });

    if (incrementoTotal === 0) {
      aplicarEstadoVisual(pontuacaoAlvo, pontuacaoAlvo, 0, false);
      alvoAtual = null;
      return;
    }

    let inicio = null;

    function passo(timestamp) {
      if (!aguardando_proxima) {
        aplicarEstadoVisual(pontuacaoAlvo, pontuacaoAlvo, 0, true);
        animacaoId = null;
        alvoAtual = null;
        return;
      }

      if (inicio === null) inicio = timestamp;
      const decorrido = timestamp - inicio;
      const progressoTempo = Math.min(1, decorrido / duracaoMs);
      const facilidade = suavizarSaida(progressoTempo);

      const pontuacaoInterpolada = Math.round(pontuacaoInicial + incrementoTotal * facilidade);
      const terminou = progressoTempo >= 1;
      const valorFinalFrame = terminou ? pontuacaoAlvo : pontuacaoInterpolada;

      aplicarEstadoVisual(valorFinalFrame, valorFinalFrame, incrementoTotal, false);

      if (!terminou) {
        animacaoId = requestAnimationFrame(passo);
      } else {
        animacaoId = null;
        alvoAtual = null;
      }
    }

    animacaoId = requestAnimationFrame(passo);
  }

  function finalizarImediatamente() {
    if (animacaoId !== null) {
      cancelAnimationFrame(animacaoId);
      animacaoId = null;
    }
    if (alvoAtual !== null) {
      aplicarEstadoVisual(alvoAtual, alvoAtual, 0, true);
      alvoAtual = null;
    }
  }

  return { animarApenasBarra, animarPontuacaoERanking, finalizarImediatamente };
})();


function calcularPontuacao() {
  const dificuldade = pergunta_selecionada.dificuldade;
  if (!acertou) {
    let pontos_ganhos = 0;
    pontos_ganhos = regras_jogador.pontos_erro ?? -100;
    // Trata casos em que a pontuação do usuário ficaria negativa
    if (pontuacoes_jogador[tema_atual] + pontos_ganhos < 0) {
      pontos_ganhos = -pontuacoes_jogador[tema_atual]
    }
    return pontos_ganhos;
  }

  let pontosBase = 0;
  switch (dificuldade) {
    case "Fácil":
      pontosBase = regras_jogador.pontos_acerto_facil;
      break;
    case "Médio":
      pontosBase = regras_jogador.pontos_acerto_medio;
      break;
    case "Difícil":
      pontosBase = regras_jogador.pontos_acerto_dificil;
      break;
    case "Extremo":
      pontosBase = regras_jogador.pontos_acerto_extremo;
      break;
    default:
      console.warn("Dificuldade desconhecida:", dificuldade);
      return 0;
  }
  let pontos_ganhos = pontosBase;
  // Trata casos em que a pontuação do usuário ficaria acima do máximo permitido
  if (pontuacoes_jogador[tema_atual] + pontos_ganhos > maxPontuacaoTema) {
    pontos_ganhos = maxPontuacaoTema - pontuacoes_jogador[tema_atual]
  }
  return pontos_ganhos;
}

function configurarEstrelas() {
  const estrelas = document.querySelectorAll(".estrela");

  estrelas.forEach((estrela, i) => {
    estrela.addEventListener("click", () => {
      const valorClicado = i + 1;

      // Se o usuário clicou EXATAMENTE na mesma quantidade que já estava marcada, ele quer REMOVER!
      if (estrelasAtuaisSelecionadas === valorClicado) {
        estrelasAtuaisSelecionadas = null;
        renderizarEstrelas(0); // Função que limpa as estrelas na tela (deixa todas vazias) 
      } else {
        // Caso contrário, define a nova nota normalmente
        estrelasAtuaisSelecionadas = valorClicado;
        renderizarEstrelas(valorClicado);
      }
    });
  });
}

function converterNotacaoQuimica(texto) {
  // Converte as notações químicas para textos normais para melhor visualização
  if (!texto) return texto;

  const mapaSubscritos = {
    '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
    '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9'
  };

  const mapaSobrescritos = {
    '⁺': '+', '⁻': '-'
  };

  return texto
    .replace(/[₀-₉]/g, char => mapaSubscritos[char])
    .replace(/[⁺⁻⁰-⁹]/g, char => mapaSobrescritos[char]);
}

async function enviarResposta() {
  const pontuacao_atual = pontuacoes_jogador[tema_atual];
  acertou = null;
  let letra_correta;
  let btnAlternativaSelecionada;

  function carregarComentarioAnterior() {
    // Estado inicial: desativado
    textarea_comentario.value = "";
    textarea_comentario.disabled = true;

    // Exibe caixa
    box_comentario.style.display = "block";

    // Se não há dado algum, não mostra
    if (!pergunta_selecionada.comentario) {
      comentario_inicial = "";
    }
    // Preenche se houver comentário anterior
    else {
      textarea_comentario.value = pergunta_selecionada.comentario;
      comentario_inicial = pergunta_selecionada.comentario;
    }

    // Ativa edição
    textarea_comentario.disabled = false;
  }

  function revelarGabaritoVisual() {
    const correta = document.querySelector(`.alternativa-btn[data-letter="${letra_correta}"]`);
    if (correta) {
      correta.classList.add('correct');
    }
    if (!acertou && btnAlternativaSelecionada && btnAlternativaSelecionada !== correta) {
      btnAlternativaSelecionada.classList.add('wrong');
    }
  }

  function mostrarResultadoResposta() {
    resultado.style.display = "flex";

    // Exibe nota, curiosidade ou explicação
    if (pergunta_selecionada.nota?.trim()) {
      let textoFormatado = converterNotacaoQuimica(pergunta_selecionada.nota);
      document.getElementById("nota-texto").innerHTML = textoFormatado;
      document.getElementById("nota-box").style.display = "block";
    }
    else {
      document.getElementById("nota-box").style.display = "none";
    }
    
    // 1. Monta o texto de status (Correto / Incorreto) com a cor correspondente
    let textoStatus = acertou 
      ? '<span style="color: lime;">✅ Resposta correta!</span>' 
      : '<span style="color: red;">❌ Resposta incorreta</span>';

    let elTextoEstatistica = '';

    try {
      let totalAcertos = pergunta_selecionada.total_acertos || 0;
      let totalRespostas = pergunta_selecionada.total_respostas || 0;
      if (!MODO_VISITANTE && !isAdmin) {
        if (acertou) totalAcertos ++;
        totalRespostas ++;
      }

      // Se tiver menos de 10 respostas, mostra indicador de "em validação"
      if (totalRespostas < 10) {
        elTextoEstatistica = `
          <span style="color: black; font-weight: 400; cursor: help;" 
            title="Estatísticas de Acertos: Dados Insuficientes"> 🎯 --/--
          </span>
        `;
      } else {
        let porcentagem = Math.round((totalAcertos / totalRespostas) * 100);
        let corPorcentagem = "#FFD700";
        if (porcentagem < 40) {corPorcentagem = "red";}
        else if (porcentagem > 70) {corPorcentagem = "lime";}

        let textoEstatistica = `🎯 ${totalAcertos}/${totalRespostas} (<span style="color: ${corPorcentagem}; font-weight: 600;">${porcentagem}%</span>)`;
        elTextoEstatistica = `
          <span style="color: black; font-weight: 600; cursor: help;" 
            title="Estatísticas de Acertos de Usuários Cadastrados">${textoEstatistica}
          </span>
        `;
      }
    } catch (erro) {
      registrarLog(`Erro ao renderizar estatísticas de acertos da pergunta: ${erro}`)
      console.error("Erro ao renderizar estatísticas de acertos da pergunta:", erro);
      // Em caso de erro, elTextoEstatistica continua vazia e o app não quebra
    }

    // Injeta no resultado
    resultado.innerHTML = textoStatus + elTextoEstatistica;
    aguardando_proxima = true;
    botoes_enviar_div.style.display = "none";

    // Carrega a aprovação de nota anterior enviada pelo usuário
    aprovacao_nota_inicial = pergunta_selecionada.aprovacao_nota;
    botaoLikeNota.classList.remove("ativo");
    botaoDislikeNota.classList.remove("ativo");
    if (aprovacao_nota_inicial === true) {
      botaoLikeNota.classList.add("ativo");
    }
    else if (aprovacao_nota_inicial === false) {
      botaoDislikeNota.classList.add("ativo");
    }

    // Pega o texto do contador para analisar a energia normal e o bônus (ex: "0 + 15" ou apenas "0")
    const textoContador = contador_perguntas_restantes.textContent.trim();
    energiaNormal = 0;
    bonusRestante = 0;

    if (textoContador.includes("+")) {
      // Formato combinado: "0 + 15"
      const partes = textoContador.split("+");
      energiaNormal = parseInt(partes[0], 10) || 0;
      bonusRestante = parseInt(partes[1], 10) || 0;
    } else {
      energiaNormal = parseInt(textoContador, 10) || 0;
    }
    const avaliacao_anterior = pergunta_selecionada.estrelas || 0;
    if (!pergunta_selecionada.id_feedback && pergunta_selecionada.oferece_bonus && energiaNormal + bonusRestante > 0) {
      avisoBonus.style.display = "block";
    } else {
      avisoBonus.style.display = "none";
    }

    // Chama as estrelas de feedback e carrega as anteriores enviadas pelo usuário
    estrelasAtuaisSelecionadas = avaliacao_anterior;
    renderizarEstrelas(avaliacao_anterior);
    estrelas_iniciais = avaliacao_anterior;
    estrelas_avaliacao.style.display = "flex";
    
    // Carrega comentário de feedback anterior do usuário caso exista
    carregarComentarioAnterior();
  }

  function mostrarBotoesAcao() {
    botoes_finalizar_div.style.display = "flex";

    // POSSÍVEL ALTERAÇÃO AQUI, SERÁ QUE NÃO DEVE USAR A FUNÇÃO PARA MODO VISITANTE TAMBÉM?
    const difPermitidas = (MODO_VISITANTE) ? dificuldadesOrdenadas : obterDificuldadesDisponiveis();
    haPerguntasDisponiveis = difPermitidas.some(dif => perguntas_por_dificuldade[dif].length > 0)

    let encerrar_quiz = false
    if (modo_jogo === "desafio") {
      encerrar_quiz = deveEncerrarQuiz(perguntas_por_dificuldade, MODO_VISITANTE, false);

      // Só encerra por falta de energia se TANTO a normal quanto o bônus estiverem esgotados (<= 0)
      if (energiaNormal <= 0 && bonusRestante <= 0) {
        encerrar_quiz = true;
        sessionStorage.setItem('exibir_modal_sem_energia', true);
      }
    }
    
    // Mostrar apenas o botão Finalizar
    if (encerrar_quiz || !haPerguntasDisponiveis) {
      btn_proxima.style.display = "none";
      btn_finalizar.style.display = "inline-block";
      btn_finalizar.style.flex = "unset"; // remove flex igual ao botão enviar
      btn_finalizar.style.width = "100%";
      btn_finalizar.style.margin = "0 auto";

    }
    // Mostrar ambos
    else {
      btn_proxima.style.display = "inline-block";
      btn_finalizar.style.display = "inline-block";
      btn_finalizar.style.flex = "1";
      btn_finalizar.style.width = "unset";
    }

    // Desabilita ambos por precaução
    btn_finalizar.disabled = true;
    btn_proxima.disabled = true;

    // Reativa após 500ms
    setTimeout(() => {
      btn_finalizar.disabled = false;
      btn_proxima.disabled = false;
    }, 500);
  }

  async function registrarResposta(resposta_usuario, pontos_ganhos, tempo_gasto) {
    try {
      const response = await fetch('/registrar_resposta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resposta_usuario,
          acertou,
          pontos_ganhos,
          tempo_gasto,
          id_pergunta: pergunta_selecionada.id_pergunta,
          versao_pergunta: pergunta_selecionada.versao_pergunta,
          tema: tema_atual,
          pontos_usuario: pontuacao_atual,
          dificuldade: pergunta_selecionada.dificuldade,
          auto_chute: autoChute
        })
      });

      const data = await response.json();

      if (data.sucesso) {
        // Atualiza a pontuação do usuário para o tema no Storage
        pontuacoes_jogador[tema_atual] = data.nova_pontuacao;
        localStorage.setItem("pontuacoes_usuario", JSON.stringify(pontuacoes_jogador));
        controladorAnimacaoPontuacao.animarPontuacaoERanking(pontuacao_atual, pontuacoes_jogador[tema_atual]);

        // Atualiza as perguntas restantes do usuário no Storage
        localStorage.setItem("perguntas_restantes", data.perguntas_restantes);

        // Se a resposta gastou o bônus, atualizamos o contador visual combinando energia + bônus
        if (data.usando_bonus && data.perguntas_bonus_restantes !== undefined) {
          contador_perguntas_restantes.textContent = `${data.perguntas_restantes} + ${data.perguntas_bonus_restantes}`;
        } else {
          contador_perguntas_restantes.textContent = data.perguntas_restantes;
        }

        // Exibe banner de conquista no topo da tela caso alguma tenha sido feita
        if (Array.isArray(data.ids_novas_conquistas)) {
          for (const idConquista of data.ids_novas_conquistas) {
            if (!idConquista || conquistasDesbloqueadasSet.has(idConquista)) continue;

            conquistasDesbloqueadasSet.add(idConquista);

            const infoCatalogo = catalogoPorId.get(idConquista);
            if (!infoCatalogo) {
              console.warn("Conquista não encontrada no catálogo do frontend:", idConquista);
              continue;
            }
            exibirBannerConquista({
              id: infoCatalogo.id,
              tier: infoCatalogo.tier,
              titulo: infoCatalogo.titulo,
              descricao: infoCatalogo.descricao,
            });
          }
        }

        return true;
      } 
      else {
        registrarLog(`1.Erro ao registrar resposta: ${data.mensagem}`);
        console.error('Erro ao registrar resposta:', data.mensagem);
        return false;
      }
    } 
    catch (err) {
      registrarLog(`2.Erro ao registrar resposta: ${err}`);
      console.error('Erro na comunicação:', err);
      return false;
    }
  }

  function registrarRespostaVisitante(resposta_usuario, pontos_ganhos, tempo_gasto) {
    let respondidas = JSON.parse(localStorage.getItem("visitante_respondidas") ?? "[]");

    // --- Lógica de Conversão GoogleAds / MicrosoftAds ---
    function analisarMetaConversao() {
      try {
        if (idsVisitantesReservados.includes(id_visitante)) return;
        const totalRespondidas = respondidas.length;
        const origemUsuario = localStorage.getItem("usuario_origem");
        
        if (!origemUsuario) return;
        const origemUsuarioLower = origemUsuario.toLowerCase();
        
        // 1. Meta de 15 perguntas respondidas
        if (totalRespondidas >= 15 && !sessionStorage.getItem('meta_15_perguntas_enviada')) {
          if (origemUsuarioLower === 'googleads') {
            registrar_15_perguntas_respondidas_google();
          } else if (origemUsuarioLower === 'microsoftads') {
            registrar_15_perguntas_respondidas_microsoft();
          }
        }
        else if (totalRespondidas >= 5 && !sessionStorage.getItem('meta_5_perguntas_enviada')) {
          if (origemUsuarioLower === 'googleads') {
            registrar_5_perguntas_respondidas_google();
          }
          else if (origemUsuarioLower === 'microsoftads') {
            registrar_5_perguntas_respondidas_microsoft();
          }
        };
      }
      catch (error) {
        console.error("não foi possível fazer registro de conversão de perguntas respondidas", error)
      }
    }

    // Registra o envio da resposta do visitante no SQL
    fetch("/registrar-resposta-visitante", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        tema: tema_atual,
        id_pergunta: pergunta_selecionada.id_pergunta,
        resposta_enviada: resposta_usuario,
        acertou,
        tempo_gasto,
        versao_pergunta: pergunta_selecionada.versao_pergunta,
        pontos_ganhos,
        pontos_usuario: pontuacao_atual,
        dificuldade: pergunta_selecionada.dificuldade,
        auto_chute: autoChute
      })
    }).catch((erro) => {
        registrarLog(`Erro ao registrar resposta de visitante: ${erro}`);
        console.warn("Falha ao registrar resposta de visitante");
    });

    // Registra localmente a pergunta respondida pelo visitante para evitar repetição
    if (!respondidas.includes(pergunta_selecionada.id_pergunta)) {
      respondidas.push(pergunta_selecionada.id_pergunta);
      localStorage.setItem("visitante_respondidas", JSON.stringify(respondidas));
    };
    
    // Incrementa perguntas respondidas como visitante para tag de conversão
    analisarMetaConversao();

    // Altera a pontuação do visitante após o envio da resposta
    controladorAnimacaoPontuacao.animarPontuacaoERanking(pontuacoes_jogador[tema_atual], pontuacoes_jogador[tema_atual] + pontos_ganhos)
    pontuacoes_jogador[tema_atual] = pontuacoes_jogador[tema_atual] + pontos_ganhos;

    localStorage.setItem("pontuacoes_visitante", JSON.stringify(pontuacoes_jogador));

    // Atualiza as perguntas restantes do visitante no localStorage
    const perguntas_restantes_anterior = Number(localStorage.getItem("perguntas_restantes_visitante") ?? maxEnergiaParaVisitantes);
    const novas_perguntas_restantes = perguntas_restantes_anterior - 1;
    localStorage.setItem("perguntas_restantes_visitante", novas_perguntas_restantes);
    contador_perguntas_restantes.textContent = novas_perguntas_restantes;
  }

  resultado.style.display = "block";
  if (!animacao_concluida || btn_enviar.disabled) return;
  resultado.style.color = "#FFD700";
  resultado.innerHTML = 'Enviando resposta...';
  btn_enviar.disabled = true;

  let resposta_usuario;
  let prosseguir_com_resultado = true;
  let pontos_ganhos = 0;
  const tempo_gasto = calcularTempoGasto();
  
  // Se o usuário optou por chutar, escolhe uma aleatoriamente
  if (!alternativaSelecionada) {
    alternativaSelecionada = letrasAlternativas[Math.floor(Math.random() * 4)];
    btnAlternativaSelecionada = document.querySelector(
      `.alternativa-btn[data-letter="${alternativaSelecionada}"]`
    );
    autoChute = true;
    selecionarAlternativa(btnAlternativaSelecionada);
  }
  else {
    autoChute = false;
    btnAlternativaSelecionada = document.querySelector('.alternativa-btn.selected');
  }
    resposta_usuario = alternativaSelecionada;
    
  // Marca a alternativa correta pelo data-letter
  if (modo_jogo === 'revisao') {
    letra_correta = pergunta_selecionada.resposta_correta;
    acertou = analisarRespostaEnviada();
  }
  else {
    const response = await fetchAutenticado(`/pergunta/${pergunta_selecionada.id_pergunta}/gabarito`);
    if (response.ok) {
      const info_pergunta = await response.json();
      letra_correta = pergunta_selecionada.resposta_correta = info_pergunta["resposta_correta"];
      acertou = analisarRespostaEnviada();
    }
    else return;
  }

  // Calcula pontos ganhos, toca áudio e salva streak de acertos ou erros
  pontos_ganhos = calcularPontuacao();
  if (acertou) {
    playSound("correct")
    // 🔥 Atualiza streaks: Incrementa acertos e zera os erros
    let acertos = parseInt(sessionStorage.getItem("acertos_consecutivos") || "0") + 1;
    sessionStorage.setItem("acertos_consecutivos", acertos);
    sessionStorage.setItem("erros_consecutivos", "0");
  }
  else {
    playSound("error");
    // 🔥 Atualiza streaks: Incrementa erros e zera os acertos
    let erros = parseInt(sessionStorage.getItem("erros_consecutivos") || "0") + 1;
    sessionStorage.setItem("erros_consecutivos", erros);
    sessionStorage.setItem("acertos_consecutivos", "0");
  };

  // Registra a resposta enviada no SQL
  if (modo_jogo === 'desafio' && !MODO_VISITANTE) {

    prosseguir_com_resultado = await registrarResposta(
      resposta_usuario,
      pontos_ganhos,
      tempo_gasto
    );
  }
  
  // Salva quantas perguntas o visitante respondeu na dificuldade e tema e registra resposta na base
  if (MODO_VISITANTE && modo_jogo === 'desafio') {
    let chaveComposta = `${tema_atual}_${pergunta_selecionada.dificuldade}`;
    // Garante que a chave existe antes de incrementar
    if (respondidasVisitantesPorDificuldade[chaveComposta] === undefined) {
      respondidasVisitantesPorDificuldade[chaveComposta] = 0;
    }
    respondidasVisitantesPorDificuldade[chaveComposta]++;
    // Salva o objeto atualizado de volta no localStorage convertendo para string
    localStorage.setItem('respondidas_visitante_por_dificuldade', JSON.stringify(respondidasVisitantesPorDificuldade));
    // Registra o envio da resposta no SQL
    registrarRespostaVisitante(resposta_usuario, pontos_ganhos, tempo_gasto)
  }
  
  if (prosseguir_com_resultado) {
    // Remove a pergunta do array para não repetir
    perguntasNaDificuldadeEscolhida.splice(indicePerguntaGlobal, 1);
    localStorage.setItem("perguntas", JSON.stringify(perguntas_por_dificuldade));

    if (modo_jogo === "desafio") {
      // Armazena informações que serão úteis depois na tela de resultado
      const info_resposta = {"id_pergunta": pergunta_selecionada.id_pergunta, "enunciado": pergunta_selecionada.enunciado,
      "alternativa_a": pergunta_selecionada.alternativa_a, "alternativa_b": pergunta_selecionada.alternativa_b,
      "alternativa_c": pergunta_selecionada.alternativa_c, "alternativa_d": pergunta_selecionada.alternativa_d,
      "resposta_correta": letra_correta, "resposta_usuario": resposta_usuario, "pontos_ganhos": pontos_ganhos,
      "dificuldade": pergunta_selecionada.dificuldade}
      perguntas_respondidas.push(info_resposta);
      localStorage.setItem("perguntas_respondidas", JSON.stringify(perguntas_respondidas));

      // 🎯 ATUALIZAÇÃO DO VETOR DE MARCOS (útil para escolha de dificuldade da próxima pergunta)
      let marcosNiveis = JSON.parse(sessionStorage.getItem("marcos_niveis") || "[\"null\", \"null\", \"null\", \"null\", \"null\"]");
      marcosNiveis = marcosNiveis.map(m => m === "null" || m === "" ? null : m);

      // Se ainda houver algum espaço vazio (null), preenche a primeira vaga vazia encontrada
      const primeiroNullIndex = marcosNiveis.indexOf(null);
      if (primeiroNullIndex !== -1) {
        marcosNiveis[primeiroNullIndex] = pergunta_selecionada.dificuldade;
      } else {
        // Se o array já estiver cheio (5 elementos), faz o efeito de fila deslizante:
        // Adiciona a nova no início, empurrando as outras, e remove a última
        marcosNiveis.unshift(pergunta_selecionada.dificuldade);
        marcosNiveis.pop();
      }
      sessionStorage.setItem("marcos_niveis", JSON.stringify(marcosNiveis));
    }
    
    // Mostra se acertou a resposta e os botões "próxima" e "finalizar"
    mostrarResultadoResposta();
    mostrarBotoesAcao();
    revelarGabaritoVisual();
  } 
  else {
    resultado.style.color = "red";
    resultado.innerHTML = 'Não foi possível se conectar com o servidor';
    btn_enviar.disabled = false;
  }
}

async function finalizarQuiz() {
  if (avisoBonus.style.display != 'none' && [null, 0].includes(pergunta_selecionada.estrelas) && pergunta_selecionada.oferece_bonus
  && !([null, 0].includes(estrelasAtuaisSelecionadas))) {
    await registrarFeedback()}
  else {
    registrarFeedback()};
  
  if (modo_jogo === 'desafio') {
    localStorage.setItem("rankings_jogador", JSON.stringify(rankings_jogador ?? {}))
    window.location.href = "/resultado";
  }
  else {
    window.location.href = "/pesquisa";
  }
}

async function mostrarAlternativas() {
  //const container = document.getElementById('alternativas-container');
  if (!alternativasContainer || !pergunta_selecionada) return;

  // Assegura que o container está visível e com coluna
  alternativasContainer.style.display = 'grid';
  const alternativas = Array.from(alternativasContainer.querySelectorAll('.alternativa-btn'));

  // 1) Prepara estado inicial
  alternativas.forEach(btn => {
    const letra = btn.dataset.letter;
    let texto = '';

         if (letra === 'A') texto = converterNotacaoQuimica(pergunta_selecionada.alternativa_a);
    else if (letra === 'B') texto = converterNotacaoQuimica(pergunta_selecionada.alternativa_b);
    else if (letra === 'C') texto = converterNotacaoQuimica(pergunta_selecionada.alternativa_c);
    else if (letra === 'D') texto = converterNotacaoQuimica(pergunta_selecionada.alternativa_d);

    btn.dataset.texto = texto || '';

    // Cria full-text se não existir
    let fullText = btn.querySelector('.full-text');
    if (!fullText) {
      fullText = document.createElement('span');
      fullText.className = 'full-text';
      btn.appendChild(fullText);
    }

    fullText.innerHTML = `
      <span class="prefixo">${letra}) </span><span class="texto"></span>
    `;

    btn.style.opacity = '0';
    btn.style.transform = 'translateY(6px)';
  });

  await sleep(PAUSA_ANTES_DA_A);

  // 2) Anima alternativas
  for (const btn of alternativas) {
    btn.style.opacity = '1';
    btn.style.transform = 'translateY(0)';

    const textoSpan = btn.querySelector('.texto');
    const texto = btn.dataset.texto;

    textoSpan.textContent = '';

    for (let i = 0; i < texto.length; i++) {
      textoSpan.textContent += texto[i];
      await sleep(VELOCIDADE_LETRA_ALTERNATIVAS);
    }

    await sleep(GAP_ENTRE_ALTERNATIVAS);
  }

  // 3) Finalização
  animacao_concluida = true;
  iniciarCronometroPergunta();

  botoes_enviar_div.style.display = "flex";
  btn_enviar.style.display = "inline-flex";
  btn_enviar.disabled = false;
}

function mostrarEnunciado(texto, elemento) {
  return new Promise(resolve => {
    elemento.textContent = "";
    let i = 0;

    const intervalo = setInterval(() => {
      // Se ainda há letras para mostrar
      if (i < texto.length) {
        elemento.textContent += texto[i];
        i++;
      }
      // Quando acaba a animação
      else {
        clearInterval(intervalo);
        mostrarAlternativas();
        resolve();
      }
    }, VELOCIDADE_LETRA_ENUNCIADO);
  });
}

async function mostrarPergunta() {
  // Remove widgets anteriores
  avisoBonus.style.display = 'none';
  alternativaSelecionada = null;
  aguardando_proxima = false;
  document.getElementById("nota-box").style.display = "none";
  resultado.style.display = "none";
  estrelas_avaliacao.style.display = "none";
  respostasAceitas.style.display = "none";
  box_comentario.style.display = "none";

  // Reseta estrelas
  document.querySelectorAll(".estrela").forEach(e => {
    e.textContent = "☆";
    e.classList.remove("dourada");
  });

  animacao_concluida = false;
  botoes_enviar_div.style.display = "none";
  btn_enviar.disabled = true;

  function escolherProximaDificuldade() {
    let disponiveis = obterDificuldadesDisponiveis(tema_atual, MODO_VISITANTE);

    // Quantidade de perguntas de cada nível de dificuldade disponíveis atualmente
    const estoqueFacil   = perguntas_por_dificuldade["Fácil"]?.length || 0;
    const estoqueMedio   = perguntas_por_dificuldade["Médio"]?.length || 0;
    const estoqueDificil = perguntas_por_dificuldade["Difícil"]?.length || 0;
    const estoqueExtremo = perguntas_por_dificuldade["Extremo"]?.length || 0;
    const estoque = {"Fácil": estoqueFacil, "Médio": estoqueMedio, "Difícil": estoqueDificil, "Extremo": estoqueExtremo};
    if (isAdmin) { console.log("Estoque: ", estoque); }
    
    // Caso esteja no modo revisão ou visitante, pega a primeira disponível com estoque
    if (modo_jogo === "revisao" || MODO_VISITANTE) return disponiveis.find(d => estoque[d] > 0) ?? null;

    // Regras que impedem níveis específicos conforme pontuação ou acertos/erros consecutivos
    let candidatasPermitidas = [...disponiveis];
    const pontuacaoTema = pontuacoes_jogador[tema_atual] ?? 0;
    // Impede "Difícil" quando a pontuação do tema for 0 (mantendo fallback se não houver alternativa com estoque)
    if (pontuacaoTema === 0) {
      const semDificil = candidatasPermitidas.filter(d => d !== "Difícil");
      if (semDificil.some(d => estoque[d] > 0)) {
        candidatasPermitidas = semDificil;
      }
    }

    const acertosConsecutivos = parseInt(sessionStorage.getItem("acertos_consecutivos") || "0");
    const errosConsecutivos = parseInt(sessionStorage.getItem("erros_consecutivos") || "0");

    let primeiraRegraAplicada = false;
    // 🔥 REGRA 1: Acertou 3+ seguidas -> Evita perguntas fáceis para elevar o desafio
    if (acertosConsecutivos === 3) {
      primeiraRegraAplicada = true;
      candidatasPermitidas = candidatasPermitidas.filter(d => d !== 'Fácil');
      if (candidatasPermitidas.length === 0) candidatasPermitidas = ['Fácil']; // Fallback se só tiver fácil
      sessionStorage.setItem("acertos_consecutivos", "0");
    }
    // 🔥 REGRA 2: Errou 3+ seguidas -> Evita perguntas extremas para dar um respiro
    else if (errosConsecutivos === 3) {
      primeiraRegraAplicada = true;
      candidatasPermitidas = candidatasPermitidas.filter(d => d !== 'Extremo');
      if (candidatasPermitidas.length === 0) candidatasPermitidas = ['Extremo']; // Fallback se só tiver extremo
      sessionStorage.setItem("erros_consecutivos", "0");
    }

    // 🎯 2. REGRA DO VETOR DE MARCOS (A cada bloco de 5)
    if (!primeiraRegraAplicada) {
      const rankingUsuario = obterInfoRankingAtual(tema_atual, MODO_VISITANTE).ranking;
      let dificuldadeAlvo = "Fácil";
      if (rankingUsuario === "Aprendiz") dificuldadeAlvo = "Médio";
      else if (rankingUsuario === "Estudante" || rankingUsuario === "Sábio") dificuldadeAlvo = "Difícil";
      else if (rankingUsuario === "Lenda") dificuldadeAlvo = "Extremo";

      // Recupera ou inicializa o array de marcos com 5 posições null: [null, null, null, null, null]
      let marcosNiveis = JSON.parse(sessionStorage.getItem("marcos_niveis") || "[\"null\", \"null\", \"null\", \"null\", \"null\"]");
      // Correção para garantir que sejam null reais do JS caso venham como string
      marcosNiveis = marcosNiveis.map(m => m === "null" || m === "" ? null : m);

      // Verifica se a dificuldade alvo já está presente no vetor atual
      const temAlvoNoMarco = marcosNiveis.includes(dificuldadeAlvo);
      // Verifica se ainda existem espaços vazios (null) no vetor
      const temEspacoVazio = marcosNiveis.includes(null);

      // Se a dificuldade alvo NÃO está no vetor E não há mais espaços vazios (o ciclo fechou sem ela)
      if (!temAlvoNoMarco && !temEspacoVazio && estoque[dificuldadeAlvo] > 0) {
        if (isAdmin) console.log(`Ciclo de 5 fechado sem ${dificuldadeAlvo}. Forçando obrigatoriamente.`);
        // Reseta o vetor de marcos para um novo ciclo, já registrando essa dificuldade
        marcosNiveis = [dificuldadeAlvo, null, null, null, null];
        sessionStorage.setItem("marcos_niveis", JSON.stringify(marcosNiveis));
        return dificuldadeAlvo;
      }
    }
    // Filtra apenas as que têm estoque dentre as permitidas pelas regras de streak
    let opcoesViaveis = [];
    for (const dif of candidatasPermitidas) {
      if (estoque[dif] > 0) {
        opcoesViaveis.push({ dificuldade: dif, estoque: estoque[dif] });
      }
    }

    // Fallback absoluto se a filtragem esvaziou o estoque daquela faixa
    if (opcoesViaveis.length === 0) {
      console.warn("Aviso: Nenhuma opção viável encontrada nas regras de streak");
      return disponiveis.find(d => estoque[d] > 0) ?? null;
    }

    // Respeita o limite de 3 repetições consecutivas do mesmo nível
    let ultimaDif = sessionStorage.getItem("ultima_dificuldade_usada") || null;
    let repeticoesDif = parseInt(sessionStorage.getItem("repeticoes_dificuldade") || "0");
    let opcoesFiltradasRepeticao = opcoesViaveis.filter(o => {
      if (o.dificuldade === ultimaDif && repeticoesDif >= 3) {
        return false;
      }
      return true;
    });

    if (opcoesFiltradasRepeticao.length > 0) {
      opcoesViaveis = opcoesFiltradasRepeticao;
    }

    // Ordena pelo MAIOR ESTOQUE disponível
    opcoesViaveis.sort((a, b) => b.estoque - a.estoque);
    let escolha = opcoesViaveis[0].dificuldade;

    // Atualiza o rastreio de repetições consecutivas para a próxima rodada
    if (escolha === ultimaDif) {
      sessionStorage.setItem("repeticoes_dificuldade", repeticoesDif + 1);
    } else {
      sessionStorage.setItem("ultima_dificuldade_usada", escolha);
      sessionStorage.setItem("repeticoes_dificuldade", "1");
    }

    return escolha;
  }

  function selecionarPergunta(listaPergunta) {
    // Recebe a lista de perguntas da dificuldade que foi escolhida
    if (!listaPergunta || listaPergunta.length === 0) {
      return -1;
    }
    
    // Pega sempre a primeira pergunta disponível daquela dificuldade
    pergunta_selecionada = listaPergunta[0];
    return 0;
  }

  // 1. Tenta recuperar o ID salvo no sessionStorage
  const idPerguntaSalva = sessionStorage.getItem("id_pergunta_ativa");
  let perguntaExistente = null;

  if (idPerguntaSalva && modo_jogo === 'desafio') {
    const idProcurado = Number(idPerguntaSalva);
    
    // Procura o ID em todas as dificuldades do dicionário
    for (const diff in perguntas_por_dificuldade) {
      const lista = perguntas_por_dificuldade[diff];
      if (Array.isArray(lista)) {
        const encontrada = lista.find(p => p.id_pergunta === idProcurado);
        if (encontrada) {
          perguntaExistente = encontrada;
          perguntasNaDificuldadeEscolhida = lista;
          indicePerguntaGlobal = lista.indexOf(encontrada);
          break;
        }
      }
    }
  }

  // 2. Se já existia uma pergunta ativa na sessão, usa ela
  // if (isAdmin) perguntaExistente = false;
  if (perguntaExistente) {
    if (isAdmin) console.log('Pergunta anterior selecionada novamente');
    pergunta_selecionada = perguntaExistente;
  } else { // Caso contrário, seleciona a próxima normalmente
    const dificuldade_selecionada = escolherProximaDificuldade();
    perguntasNaDificuldadeEscolhida = perguntas_por_dificuldade[dificuldade_selecionada];
    indicePerguntaGlobal = selecionarPergunta(perguntasNaDificuldadeEscolhida);

    if (indicePerguntaGlobal === -1 || !pergunta_selecionada) {
      console.warn("Nenhuma pergunta disponível");
      return;
    }
    // Persiste o ID da nova pergunta selecionada no sessionStorage
    if (!MODO_VISITANTE && modo_jogo === 'desafio') sessionStorage.setItem("id_pergunta_ativa", pergunta_selecionada.id_pergunta);
  }
  if (isAdmin) {
    //console.log(`Dificuldade selecionada: ${pergunta_selecionada.dificuldade}`);
    console.log(`Pergunta selecionada: (${pergunta_selecionada.id_pergunta}/${pergunta_selecionada.grupo}) ${pergunta_selecionada.enunciado}`);
  }
  window.avaliacaoAtual = 0;

  // Faz animação do enunciado da pergunta
  const enunciadoElemento = document.getElementById("pergunta-enunciado");
  
  // Mostra o nível da pergunta
  const dificuldade = pergunta_selecionada.dificuldade
  const titulo = document.getElementById("tema-nivel-pergunta");
  titulo.textContent = `${tema_atual} - ${dificuldade}`;

  // Define a cor com base na dificuldade
  titulo.style.color = coresDificuldade[dificuldade.toLowerCase()] ?? "#000000";

  let ranking_jogador = obterInfoRankingAtual(tema_atual, MODO_VISITANTE).ranking
  regras_jogador = regras_pontuacao.find(r => r.ranking === ranking_jogador);

  const enunciadoPerguntaFormatado = converterNotacaoQuimica(pergunta_selecionada.enunciado);
  await mostrarEnunciado(enunciadoPerguntaFormatado, enunciadoElemento);
}

async function proximaPergunta() {
  controladorAnimacaoPontuacao.finalizarImediatamente();
  registrarFeedback();

  function resetarAlternativas() {
    alternativaBtns.forEach(btn => {
      // Remove estados visuais
      btn.classList.remove('selected', 'correct', 'wrong');

      // Garante que o botão exista visualmente
      btn.style.opacity = '0';

      const fullText = btn.querySelector('.full-text');
      if (fullText) {fullText.textContent = ''};
    });

    alternativaSelecionada = null;
  }

  // Esconde incremento de pontos ao chamar nova pergunta
  document.querySelectorAll('[data-ui="pontuacao"]').forEach(el => {
    el.classList.remove("show_inc");
    el.classList.add("hide-inc");
  })

  btn_enviar.textContent = 'Chutar';
  btn_enviar.classList.add("chutar");
  autoChute = false;

  if (haPerguntasDisponiveis) {
    resetarAlternativas();
    document.getElementById('botoes-acao').style.display = "none";
    estrelas_avaliacao.style.display = "none";
    resultado.style.display = "none";
    box_comentario.style.display = "none";
    document.getElementById("nota-box").style.display = "none";
    mostrarPergunta();
    aguardando_proxima = false;
  }
}

async function registrarFeedback() {
  let bonusPorAvaliacao = false;
  if (avisoBonus.style.display != 'none' && [null, 0].includes(pergunta_selecionada.estrelas) && pergunta_selecionada.oferece_bonus
  && !([null, 0].includes(estrelasAtuaisSelecionadas))) bonusPorAvaliacao = true;

  const comentario_atual = textarea_comentario?.value?.trim() || "";
  const aprovacao_nota_atual = obterAprovacaoNotaAtual();
  const mudouEstrelas = estrelasAtuaisSelecionadas !== estrelas_iniciais;
  const mudouComentario = comentario_atual !== comentario_inicial;
  const mudouAprovacaoNota = aprovacao_nota_atual !== aprovacao_nota_inicial;

  if (!mudouEstrelas && !mudouComentario && !mudouAprovacaoNota) return;

  if (modo_jogo === 'revisao' && mudouEstrelas) acertou = null; // Não registra se o usuário
  // acertou caso ele tenha avaliado no modo revisão (normalmente os feedbacks de 1 estrela
  // só são enviados quando o usuário erra no modo valendo pontos)
  
  function obterAprovacaoNotaAtual() {
    if (botaoLikeNota.classList.contains("ativo")) return true;
    if (botaoDislikeNota.classList.contains("ativo")) return false;
    return null;
  }

  function atualizarEnergiaAtual(data) {
    if (data.perguntas_restantes !== undefined) {
      localStorage.setItem("perguntas_restantes", data.perguntas_restantes);

      const textoAtual = contador_perguntas_restantes.textContent;
      if (textoAtual.includes("+")) {
        const partes = textoAtual.split("+");
        const bonusLateralAtual = partes[1].trim();
        contador_perguntas_restantes.textContent = `${data.perguntas_restantes} + ${bonusLateralAtual}`;
      } else {
        contador_perguntas_restantes.textContent = data.perguntas_restantes;
      }
    }
    // 2. Atualiza energia para visitante no localStorage quando houver bônus
    else if (bonusPorAvaliacao) {
      const perguntas_restantes_atual = Number(
        localStorage.getItem("perguntas_restantes_visitante") ?? maxEnergiaParaVisitantes
      );
      const novas_perguntas_restantes = perguntas_restantes_atual + 1;
      localStorage.setItem("perguntas_restantes_visitante", novas_perguntas_restantes);
      contador_perguntas_restantes.textContent = novas_perguntas_restantes;
    }

  }

  function exibirBannersConquistasFeedbacks(data) {
    if (!MODO_VISITANTE && Array.isArray(data.ids_novas_conquistas)) {
      for (const idConquista of data.ids_novas_conquistas) {
        if (!idConquista || conquistasDesbloqueadasSet.has(idConquista)) continue;

        conquistasDesbloqueadasSet.add(idConquista);

        const infoCatalogo = catalogoPorId.get(idConquista);
        if (!infoCatalogo) {
          console.warn("Conquista não encontrada no catálogo do frontend:", idConquista);
          continue;
        }

        exibirBannerConquista({
          id: infoCatalogo.id,
          tier: infoCatalogo.tier,
          titulo: infoCatalogo.titulo,
          descricao: infoCatalogo.descricao,
        });
      }
    }
  }

  try {
    const response = await fetch("/enviar_feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nome_usuario: localStorage.getItem('nome_usuario'),
        acertou: acertou,
        atualizar_feedback_nota: mudouAprovacaoNota,
        atualizar_feedback_estrelas: mudouEstrelas || mudouComentario,
        id_pergunta: pergunta_selecionada.id_pergunta,
        tema: tema_atual,
        enunciado: pergunta_selecionada.enunciado,
        versao_pergunta: pergunta_selecionada.versao_pergunta,
        versao_nota: pergunta_selecionada.versao_nota,
        aprovacao_nota: aprovacao_nota_atual,
        estrelas: estrelasAtuaisSelecionadas,
        comentario: comentario_atual,
        dificuldade: pergunta_selecionada.dificuldade,
        bonus_por_avaliacao: bonusPorAvaliacao
      })
    });
    const data = await response.json();
    if (data && data.sucesso) {
      atualizarEnergiaAtual(data);
      exibirBannersConquistasFeedbacks(data);
    }
  } catch (erro) {
    registrarLog(`Erro ao enviar feedback: ${erro}`);
    console.error("Erro ao enviar feedback:", erro);
  }
}

function renderizarEstrelas(valor) {
  estrelas.forEach((estrela, index) => {
    if (index < valor) {
      estrela.textContent = "★";
      estrela.classList.add("dourada");
    } else {
      estrela.textContent = "☆";
      estrela.classList.remove("dourada");
    }
  });
}

function analisarRespostaEnviada() {
  if (!alternativaSelecionada) return false;
  return alternativaSelecionada === pergunta_selecionada.resposta_correta;
}

function selecionarAlternativa(btn) {
  if (!btn || aguardando_proxima || btn_enviar.disabled) return;
  if (!autoChute) {
    btn_enviar.textContent = 'Enviar';
    btn_enviar.classList.remove("chutar");
  };

  alternativaBtns.forEach(b => b.classList.remove("selected"));
  // Opção de desselecionar a alternativa marcada
  if (alternativaSelecionada === btn.dataset.letter) {
    alternativaSelecionada = null;
    btn_enviar.classList.add("chutar");
    btn_enviar.textContent = 'Chutar';
  }
  // Opção de selecionar nova alternativa
  else {
    btn.classList.add("selected");
    alternativaSelecionada = btn.dataset.letter || null;
  }
}

const PREFIXO_MODAL_GUIA = 'ddp_modal_guia_quiz_v1';

function obterChaveModalGuia() {
  if (MODO_VISITANTE) {
    const idVisitante = (localStorage.getItem('id_visitante') || '').trim();
    return idVisitante
      ? `${PREFIXO_MODAL_GUIA}:visitante:${idVisitante}`
      : `${PREFIXO_MODAL_GUIA}:visitante:anon`;
  }

  const idUser = Number(localStorage.getItem('id_usuario') ?? '0');
  return idUser > 0
    ? `${PREFIXO_MODAL_GUIA}:usuario:${idUser}`
    : `${PREFIXO_MODAL_GUIA}:usuario:anon`;
}

function abrirModalGuiaQuiz({ segundosBloqueio = 0, salvarAoFechar = false } = {}) {
  const backdrop = document.getElementById('modal-guia-quiz');
  const btnFechar = document.getElementById('btn-fechar-modal-guia');
  const titulo = document.getElementById('modal-guia-titulo');
  const blocoDificuldade = document.getElementById('modal-guia-dificuldade');

  if (!backdrop || !btnFechar) {
    return Promise.resolve();
  }

  if (titulo) {
    titulo.textContent = 'Guia para Avaliar Perguntas';
  }
  if (blocoDificuldade) {
    blocoDificuldade.style.display = 'none';
  }

  backdrop.classList.add('visivel');

  return new Promise((resolve) => {
    let restante = segundosBloqueio;
    let timerId = null;

    const atualizarBotao = () => {
      const bloqueado = restante > 0;
      btnFechar.disabled = bloqueado;
      btnFechar.style.opacity = bloqueado ? '0.55' : '1';
      btnFechar.style.cursor = bloqueado ? 'not-allowed' : 'pointer';
    };

    atualizarBotao();

    if (restante > 0) {
      timerId = window.setInterval(() => {
        restante -= 1;
        atualizarBotao();
        if (restante <= 0 && timerId !== null) {
          window.clearInterval(timerId);
          timerId = null;
        }
      }, 1000);
    }

    const fechar = () => {
      if (btnFechar.disabled) return;
      if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
      btnFechar.removeEventListener('click', fechar);
      backdrop.classList.remove('visivel');

      if (salvarAoFechar) {
        try {
          localStorage.setItem(obterChaveModalGuia(), '1');
        } catch (_) {}
      }
      resolve();
    };

    btnFechar.addEventListener('click', fechar);
  });
}

function aguardarModalGuiaQuiz({ segundosBloqueio = 3 } = {}) {
  const chave = obterChaveModalGuia();
  let jaViu = false;

  try {
    jaViu = localStorage.getItem(chave) === '1';
  } catch (_) {
    jaViu = false;
  }

  if (jaViu) {
    return Promise.resolve();
  }

  return abrirModalGuiaQuiz({ segundosBloqueio, salvarAoFechar: true });
}

document.addEventListener("DOMContentLoaded", async () => {
  
  // Seleciona todos os links de anúncio
  const banners = document.querySelectorAll('.ad-sidebar');
  banners.forEach(banner => {
    banner.addEventListener('click', function() {
      registrarInteracaoAnuncio(this.querySelector('a'), "Clique", tema_atual)
    });
  });

  // Adiciona som de tecla digitada nas caixas de texto
  if (box_comentario) {
    box_comentario.addEventListener("keydown", (e) => {playKeySound(e)});
  }

  // Exibe a energia atual no símbolo de energia
  const num_perguntas_restantes = contador_perguntas_restantes;
  if (!MODO_VISITANTE) {
    const energiaNormal = localStorage.getItem("perguntas_restantes") || "0";
    const bonusRestantes = parseInt(sessionStorage.getItem("perguntas_bonus_restantes") || "0", 10);
    // Se tiver bônus ativo, exibe junto; caso contrário, exibe só a energia normal
    if (bonusRestantes > 0) {
      num_perguntas_restantes.textContent = `${energiaNormal} + ${bonusRestantes}`;
    } else {
      num_perguntas_restantes.textContent = energiaNormal;
    }
  }
  else {
    num_perguntas_restantes.textContent = `${localStorage.getItem("perguntas_restantes_visitante")}`;
  }
  icone_perguntas_restantes.style.visibility = 'visible';

  btn_enviar.classList.add("chutar");
  btn_enviar.textContent = 'Chutar';
  // Implementa a função de marcar alternativas
  alternativaBtns.forEach(btn => {
    btn.addEventListener('click', () => selecionarAlternativa(btn));
  });

  // Implementa a função de chamar próxima pergunta
  if (btn_proxima) {
    btn_proxima.addEventListener("click", () => {
      playSound("click");
      proximaPergunta();
    })
  }

  // Implementa a função para finalizar o quiz
  if (btn_finalizar) {
    btn_finalizar.addEventListener("click", () => {
      playSound("click");
      finalizarQuiz();
    })
  }

  // Implementa a função de enviar resposta
  if (btn_enviar) {
    btn_enviar.addEventListener("click", () => {
      if (modo_jogo === 'desafio') {playSound("click")};
      enviarResposta();
    })
  }

  // Implementa a função para enviar resposta com enter
  window.addEventListener('keydown', function(event) {
    if (event.key === 'Enter') {
      event.preventDefault();

      // Verifica se o botão de enviar está visível
      if (btn_enviar && botoes_enviar_div.style.display !== "none") {
        enviarResposta();
      }
      else if (aguardando_proxima) {
        if (btn_proxima.offsetParent === null && !btn_proxima.disabled) {
          finalizarQuiz()
        }
        else if (!btn_proxima.disabled) {
          proximaPergunta()
        }
      }
    }
  });

  await aguardarModalGuiaQuiz();

  // Chama as funções que são necessárias na inicialização
  controladorAnimacaoPontuacao.animarApenasBarra(pontuacoes_jogador[tema_atual]);
  await mostrarPergunta();
  configurarEstrelas();
})
