import { deveEncerrarQuiz, obterPerguntasDisponiveis, exibirMensagem, obterInfoRankingAtual, pontuacaoTemaPadraoVisitantes, registrarLog, registrarInteracaoAnuncio, sincronizarPontuacoesVisitante, slugify, temas_disponiveis, tratarMensagemErro, fetchAutenticado } from "./utils.js";
import { playSound } from "./sound.js";

const maxEnergiaParaVisitantes = 30;

document.addEventListener("DOMContentLoaded", async () => {

  function redirecionarParaLogin(mensagemLogin = null) {
    if (mensagemLogin) localStorage.setItem("auth_message", mensagemLogin);
    window.location.href = "/login";
  }

  redirecionarParaLogin('Site em manutenção, voltaremos dentro de alguns instantes');
  if (isAdmin) console.log('Site em manuntenção');
  return;

  // Exige ir para o login caso a versão do app tenha sido modificada
  function validateAppVersionHome() { // Depois pode ir para o utils
    /*
    if (localStorage.getItem('app_version') !== '2.0.1') {
      localStorage.setItem('app_version', '2.0.1');
      localStorage.setItem("auth_message", "Sua sessão expirou devido a uma atualização recente do sistema. Por favor, logue novamente");
      window.location.href = '/login';
    }*/
  }

  let permitir_escolher_tema = false;
  let tema_atual = null;
  let idVisitante = localStorage.getItem("id_visitante");
  const idUsuario = localStorage.getItem("id_usuario");
  const rawModoVisitante = document.body.dataset.modoVisitante;
  const MODO_VISITANTE =
    rawModoVisitante === "true" ? true :
    rawModoVisitante === "false" ? false :
    null;

  if (MODO_VISITANTE === null) redirecionarParaLogin('Sessão expirada')
  else if (MODO_VISITANTE === false) {
    if (!idUsuario) redirecionarParaLogin('Sessão expirada');
    // validateAppVersionHome();
  }

  const maxEnergiaUsuarios = 500;
  localStorage.setItem("modoVisitante", MODO_VISITANTE ? "true" : "false");
  localStorage.setItem('limite_energia', maxEnergiaUsuarios);
  const idsUsuariosIsentos = ['291', '439'] // Usuários que não recebem convite para compra de energia
  const isAdmin = window.ADS_CONFIG.isAdmin;
  const cotasVisitante = {'Fácil': 1, 'Médio': 3, 'Difícil': 3, 'Extremo': 0}; // 4. Cotas máximas permitidas para visitantes
  const mensagem            = document.getElementById("mensagem");

  // Widgets do modal
  const modal               = document.getElementById("modal");
  const msgModal            = document.getElementById("modal-msg");
  const btnModalPrimario    = document.getElementById("btn-modal-primario");
  const btnModalSecundario  = document.getElementById("btn-modal-secundario");
  const spanEmail           = modal.querySelector("#email-usuario");

  // Widgets dos anúncios no topo
  const bannerTopoEsquerda  = document.getElementById("banner-topo-esquerda");
  const bannerTopoDireita   = document.getElementById("banner-topo-direita");

  // Widgets do cabeçalho da página
  const userName            = document.getElementById("user-name");
  const perguntas_restantes = document.getElementById("perguntas-count");
  const btn_criar_conta     = document.getElementById("btn-criar-conta");
  const btn_perfil          = document.getElementById("btn-perfil");
  const btn_opcoes          = document.getElementById("btn-opcoes");
  const btn_pesquisa        = document.getElementById("btn-pesquisa");
  const btn_doacoes         = document.getElementById("btn-doacoes");
  const btn_logout          = document.getElementById("btn-logout");
  let btnsHeader;

  // Widgets do modo teste (para desenvolvedor testar perguntas recém-lançadas)
  const modoTesteWrapper    = document.getElementById("modo-teste-wrapper");
  const checkModoTeste      = document.getElementById("modo-teste-toggle");
  const modoTeste           = JSON.parse(sessionStorage.getItem("modo_teste") ?? "false");
  const corMensagemAlerta   = 'yellow'
  
  /*
  if (idsVisitantesReservados.includes(idVisitante)) {
    localStorage.removeItem("pontuacoes_visitante");
    localStorage.removeItem("perguntas_restantes_visitante");
    localStorage.removeItem("visitante_respondidas");
    localStorage.removeItem("respondidas_visitante_por_dificuldade"); // Pode ser substituído pela lista acima
    sessionStorage.removeItem("id_pergunta_ativa");
  }*/
  
  // Gera ID de visitante para o usuário caso não tenha
  if (!idVisitante) {
    idVisitante = crypto.randomUUID();
    localStorage.setItem("id_visitante", idVisitante);
  }

  if (MODO_VISITANTE) {
    btnsHeader = [btn_perfil, btn_pesquisa, btn_doacoes, btn_logout];
    btn_criar_conta.style.display = "";
    btn_criar_conta.addEventListener("click", async () => {
      sessionStorage.setItem("ir_para_aba_registro", true);
      await fetch("/pagina_destino", { // Registra na base acesso à aba de registro pelo botão de criar conta
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pagina_destino: "Home -> Registro" })
      });
      window.location.href = "/";
    })

    // Cria as informações de perguntas restantes do usuário
    if (!localStorage.getItem("perguntas_restantes_visitante")) {
      localStorage.setItem("perguntas_restantes_visitante", maxEnergiaParaVisitantes);
    }

    // Cria pontuações de usuário como visitante
    sincronizarPontuacoesVisitante(pontuacaoTemaPadraoVisitantes);

    // Cria armazenamento de ids de perguntas já respondidas no localStorage
    if (!localStorage.getItem("visitante_respondidas")) {
      localStorage.setItem("visitante_respondidas", JSON.stringify([]));
    }

    // Verifica e inicializa o controle de perguntas respondidas por tema e dificuldade no localStorage
    if (!localStorage.getItem("respondidas_visitante_por_dificuldade")) {
      const dicRespondidasPorDificuldade = {};
      const dificuldades = ['Fácil', 'Médio', 'Difícil', 'Extremo'];

      // Para cada tema, cria uma chave para cada nível de dificuldade
      temas_disponiveis.forEach(tema => {
        dificuldades.forEach(nivel => {
          let chaveComposta = `${tema}_${nivel}`;
          dicRespondidasPorDificuldade[chaveComposta] = 0; // Começa com zero respostas respondidas
        });
      });

      // Salva no localStorage convertido em string JSON
      localStorage.setItem("respondidas_visitante_por_dificuldade", JSON.stringify(dicRespondidasPorDificuldade));
    }

    fetch("/api/registrar_visitante", { // Registra o id de visitante em session no backend
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id_visitante: idVisitante })
    }).catch(() => console.warn("Falha ao registrar modo visitante"));
  }
  else {
    btnsHeader = [btn_opcoes, btn_doacoes, btn_perfil, btn_pesquisa, btn_logout];
  }

  // Renderiza os botões do header
  btnsHeader.forEach(btn => {btn.style.display = ""});

  function abrirModal({titulo = "", corpoHTML = "", textoPrimario = null, textoSecundario = null, onPrimario = null, onSecundario = null, ativarBotaoPrimario = true, ativarBotaoSecundario = true
  }) {
    // Bloqueia interação geral
    btnModalPrimario.disabled = true;
    btnModalSecundario.disabled = true;
    setTimeout(() => {
      if (ativarBotaoPrimario) btnModalPrimario.disabled = false;
      if (ativarBotaoSecundario) btnModalSecundario.disabled = false;
    }, 1000);

    // Conteúdo
    modal.querySelector("h3").textContent = titulo;
    modal.querySelector("#texto-modal").innerHTML = corpoHTML;
    if (spanEmail) spanEmail.textContent = "";

    // Botão primário
    if (textoPrimario) {
      btnModalPrimario.textContent = textoPrimario;
      btnModalPrimario.style.display = "";
      btnModalPrimario.onclick = onPrimario;
    }
    else {
      btnModalPrimario.style.display = "none";
    }

    // Botão secundário
    if (textoSecundario) {
      btnModalSecundario.textContent = textoSecundario;
      btnModalSecundario.style.display = "";
      btnModalSecundario.onclick = onSecundario;
    }
    else {
      btnModalSecundario.style.display = "none";
    }

    // Exibe o modal
    modal.classList.remove("hidden");
  }

  async function exibirAnuncios() {
    //if (window.ADS_CONFIG.isAdmin) sessionStorage.removeItem("anuncios_vistos");

    // 1. Obtém o horário atual de Brasília/São Paulo
    const agoraSP = new Date(new Date().toLocaleString("en-US", {timeZone: "America/Sao_Paulo"}));

    function configurarBanner(container, produto) {
      const linkElement = container.querySelector(".link-anuncio-geral");
      const imgProd = container.querySelector(".produto-container img");
      const imgLogo = container.querySelector(".logo-container img");
      
      // Carrega o logotipo do provedor
      if (produto.provedor === 'Amazon') {
        imgLogo.src = "https://res.cloudinary.com/j70fhijc/image/upload/f_auto,q_auto/logotipoAmazon";
      }
      else if (produto.provedor === 'Mercado Livre'){
        imgLogo.src = "https://res.cloudinary.com/j70fhijc/image/upload/f_auto,q_auto/logotipoMercadoLivre03";
      }
      else {
        imgLogo.src = "";
      }
      
      if (linkElement) {
        linkElement.setAttribute('data-id-anuncio', produto.id);
        linkElement.setAttribute('data-provedor-anuncio', produto.provedor);
        linkElement.setAttribute('data-tipo-midia-anuncio', produto.tipo_midia);
        linkElement.href = produto.link;

        // 1. REGISTRO DE IMPRESSÃO (Garante que só registra 1 impressão por ID de anúncio renderizado nesta sessão)
        const chaveImpressaoSessao = `imp_${produto.id}`;
        if (typeof registrarInteracaoAnuncio === 'function' && !sessionStorage.getItem(chaveImpressaoSessao)) {
          sessionStorage.setItem(chaveImpressaoSessao, 'true');
          registrarInteracaoAnuncio(linkElement, 'Impressão', produto.tema);
        }

        // 2. REGISTRO DE CLIQUE LIMPO (Remove qualquer listener anterior do elemento clonado/atual)
        if (linkElement._clickhandler) {
          linkElement.removeEventListener('click', linkElement._clickhandler);
        }

        linkElement._clickhandler = function(e) {
          // Evita múltiplos disparos num curto espaço de tempo (debounce de 1 segundo)
          const agora = Date.now();
          if (linkElement._ultimoClique && (agora - linkElement._ultimoClique < 1000)) {
            return;
          }
          linkElement._ultimoClique = agora;

          registrarInteracaoAnuncio(linkElement, 'Clique', produto.tema);
        };

        // Adiciona o listener apenas no 'click' geral (o navegador já lida com botão do meio abrindo o href nativamente)
        linkElement.addEventListener('click', linkElement._clickhandler);
      }

      if (imgProd) imgProd.src = produto.imagem;
    }


    // --- FUNÇÃO AUXILIAR: SELEÇÃO POR PRIORIDADE COM ROTAÇÃO NO SESSIONSTORAGE ---
    function selecionarMelhorAnuncio(lista) {
      if (!lista || lista.length === 0) return null;

      // Ordena por prioridade (maior número = maior prioridade)
      // Em caso de empate na prioridade, desempata aleatoriamente
      const listaOrdenada = [...lista].sort((a, b) => {
        const prioA = Number(a.prioridade || 0);
        const prioB = Number(b.prioridade || 0);
        if (prioB !== prioA) return prioB - prioA;
        return 0.5 - Math.random(); 
      });

      // Carrega os IDs já vistos da sessionStorage
      let vistos = JSON.parse(sessionStorage.getItem("anuncios_vistos") || "[]");

      // Procura o anúncio de maior prioridade que AINDA NÃO foi visto
      let escolhido = listaOrdenada.find(a => !vistos.includes(a.id));

      // Se todos os anúncios da lista já foram vistos nesta sessão, reseta o histórico para essa lista
      if (!escolhido) {
        const idsLista = listaOrdenada.map(a => a.id);
        vistos = vistos.filter(id => !idsLista.includes(id));
        escolhido = listaOrdenada[0];
      }

      // Salva o ID escolhido no sessionStorage para a rotação das próximas páginas
      if (escolhido) {
        vistos.push(escolhido.id);
        sessionStorage.setItem("anuncios_vistos", JSON.stringify(vistos));
      }

      return escolhido;
    }

    try {
      const resposta = await fetch('/api/obter_anuncios?tema=Banner horizontal');
      const dados = await resposta.json();

      // 2. Filtra anúncios válidos (não expirados e de acordo com a permissão do usuário)
      const filtrarValidos = (lista) => (lista || []).filter(a => {
        const expira = new Date(a.oferta_expira_em);
        return expira > agoraSP && (
          window.ADS_CONFIG.isAdmin || 
          (a.disponivel_visitantes === true && MODO_VISITANTE) || 
          (a.disponivel_usuarios && !MODO_VISITANTE)
        );
      });

      const anunciosAmazon = filtrarValidos(dados['Amazon']);
      const anunciosML = filtrarValidos(dados['Mercado Livre']);

      // Lista unificada com todos os anúncios válidos disponíveis
      const todosAnunciosValidos = [...anunciosAmazon, ...anunciosML];

      if (!window.ADS_CONFIG.isMobile) {
        // --- DESKTOP: Amazon na Esquerda, Mercado Livre na Direita ---
        
        // Amazon (Esquerda)
        const melhorAmazon = selecionarMelhorAnuncio(anunciosAmazon);
        if (melhorAmazon) {
          configurarBanner(bannerTopoEsquerda, melhorAmazon);
          bannerTopoEsquerda.style.visibility = "visible";
        } else {
          bannerTopoEsquerda.style.visibility = "hidden";
        }

        // Mercado Livre (Direita)
        const melhorML = selecionarMelhorAnuncio(anunciosML);
        if (melhorML) {
          configurarBanner(bannerTopoDireita, melhorML);
          bannerTopoDireita.style.visibility = "visible";
        } else {
          bannerTopoDireita.style.visibility = "hidden";
        }

      } else {
        // --- MOBILE: Sempre exibe no bannerTopoEsquerda o melhor entre TODOS ---
        
        const melhorGeralMobile = selecionarMelhorAnuncio(todosAnunciosValidos);
        if (melhorGeralMobile) {
          configurarBanner(bannerTopoEsquerda, melhorGeralMobile);
          bannerTopoEsquerda.style.visibility = "visible";
        } else {
          bannerTopoEsquerda.style.visibility = "hidden";
        }

        // O banner da direita fica oculto no mobile
        bannerTopoDireita.style.visibility = "hidden";
        bannerTopoDireita.style.display = "none";
      }
    }
    catch (erro) {
      console.error("Falha ao carregar anúncios:", erro);
    }
  }

  // Coloca botão de modo teste
  function inserirBotaoModoTeste() {
    // Registra no backend se modo teste for selecionado (apenas para admin)
    async function registrarModoTeste() {
      const config = window.ADS_CONFIG;
      config.registrandoModoTeste = true;
    
      sessionStorage.setItem("modo_teste", checkModoTeste.checked);
      await fetch("/api/modo_teste", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ modo_teste: checkModoTeste.checked})
      }).catch(() => console.warn("Falha ao registrar modo teste"));
      config.registrandoModoTeste = false;
    }

    modoTesteWrapper.style.display = 'flex';
    if (modoTeste) checkModoTeste.checked = modoTeste;
    if (checkModoTeste) {
      registrarModoTeste();
      checkModoTeste.addEventListener("change", () => {registrarModoTeste()});
    };
  }

  if (isAdmin && !MODO_VISITANTE) inserirBotaoModoTeste();
  exibirAnuncios();

  function atualizarBadgesBonus(bonusArray) {
    // Garante que temos um array válido para iterar (evita erros se vier vazio ou undefined)
    const listaBonus = bonusArray || [];

    // Pega todos os badges de bônus presentes na tela da home
    const todosOsBadges = document.querySelectorAll('.bonus-badge');

    todosOsBadges.forEach(badge => {
      const temaBadge = badge.getAttribute('data-tema-badge');
      
      // Procura se este tema específico está na lista de bônus ativos vindos do backend
      const bonusDoTema = listaBonus.find(b => b.tema.toLowerCase() === temaBadge.toLowerCase() && b.perguntas_bonus_restantes > 0);

      if (bonusDoTema) {
        // Se tem bônus válido, atualiza o texto, o title e garante a classe 'ativo'
        badge.innerHTML = `🎁 +${bonusDoTema.perguntas_bonus_restantes}`;
        badge.title = `Bônus ativo: ${bonusDoTema.perguntas_bonus_restantes} perguntas gratuitas em ${bonusDoTema.tema}!`;
        badge.classList.add('ativo');
      } else {
        // Se não tem bônus (acabou ou expirou), remove a classe 'ativo' e limpa o HTML do badge
        badge.classList.remove('ativo');
        badge.innerHTML = '';
        badge.title = '';
      }
    });
  }

  async function iniciarQuiz(event) {

    function tratarErrosInicioQuiz(response, data, prefixo = "0") {
      if (response.status === 401) { 
          registrarLog(`${prefixo}.1 Erro - Quiz não iniciado: ${data.erro}`);
          redirecionarParaLogin("Sessão expirada");
          return;
      }
      registrarLog(`${prefixo}.2 Erro - Quiz não iniciado: ${data.erro}`);
      exibirMensagem(mensagem, 'Não foi possível iniciar o quiz, tente novamente mais tarde', 'red', true, false, 'flex');
      permitir_escolher_tema = true;
    }

    try { // Registra tentativa de início de quiz caso seja o primeiro login na conta do usuário
      if (!MODO_VISITANTE) {
        let jaTentouAntes = localStorage.getItem('primeira_tentativa_inicio_quiz');
        // if (window.ADS_CONFIG.isAdmin) jaTentouAntes = false;
        if (!jaTentouAntes) registrarLog('Tentativa de iniciar Quiz');
      }
    } catch (error) {console.error("Erro no bloco de rastreamento:", error)};

    // Retorna caso não seja permitido iniciar o quiz
    const config = window.ADS_CONFIG;
    if (config.registrandoModoTeste) {
      registrarLog('Retorno - registrando modo teste');
      return;
    }
    if (!permitir_escolher_tema) return;

    playSound("click");
    permitir_escolher_tema = false; // Para não tentar iniciar outro enquanto um quiz é carregado

    // Atualiza o tema atual, modo de jogo e tipo de pergunta no localStorage
    tema_atual = decodeURIComponent(event.currentTarget.dataset.tema);
    localStorage.setItem("tema_atual", tema_atual);
    localStorage.setItem("modo_jogo", 'desafio');

    if (!tema_atual) {
      console.error("Tema não definidos na URL");
      permitir_escolher_tema = true;
      registrarLog('Retorno - tema não definido');
      return;
    };

    // Decide se deve exibie mensagem avisando que as perguntas acabaram
    let perguntas_restantes_atuais = parseInt(perguntas_restantes?.textContent.split("/")[0] ?? "0", 10);
    // if (isAdmin) perguntas_restantes_atuais = 0;

    let temBonusParaEsteTema = false;
    if (!MODO_VISITANTE) {
      try {
        // 1. Busca os bônus atualizados diretamente do banco antes de validar a entrada
        const response = await fetch("/api/verificar_bonus_temas");
        const data = await response.json();

        if (data.success) {
          // Atualiza a variável global de bônus
          window.bonusTemasAtuais = data.bonus_energia;
          
          // Atualiza visualmente os badges/símbolos nos cards de temas da tela
          atualizarBadgesBonus(data.bonus_energia);
        }
        // 2. Verifica se o usuário tem bônus para ESTE tema específico
        temBonusParaEsteTema = window.bonusTemasAtuais && window.bonusTemasAtuais.some(
          b => b.tema === tema_atual && b.perguntas_bonus_restantes > 0
        );
      } catch (error) {
        console.error("Erro ao atualizar bônus de temas:", error);
      }
    }
    if (perguntas_restantes_atuais <= 0 && !temBonusParaEsteTema) {
      if (!MODO_VISITANTE) {
        exibirMensagem(mensagem, `Energia esgotada, aguarde a recarga diária ou realize a compra de energia para responder novas perguntas`, corMensagemAlerta, true, false, 'flex');
      }
      else {
        exibirMensagem(mensagem, `É necessário criar uma conta para ter acesso ao conteúdo completo do jogo`, corMensagemAlerta, true, false, 'flex');
      }
      permitir_escolher_tema = true;
      registrarLog('Retorno - sem energia');
      return;
    }
    
    exibirMensagem(mensagem, "Preparando quiz...", '#d1d1d1ff', false, false, 'flex')

    // Carrega as perguntas para o quiz
    try {
      // Reinicia variáveis do session de quizzes anteriores
      sessionStorage.removeItem("ultima_dificuldade_usada");
      sessionStorage.removeItem("repeticoes_dificuldade");
      sessionStorage.removeItem("erros_consecutivos");
      sessionStorage.removeItem("acertos_consecutivos");
      sessionStorage.removeItem("marcos_niveis");

      if (!MODO_VISITANTE) {
        const rankingUsuario = obterInfoRankingAtual(tema_atual).ranking;
        const response = await fetch(`/api/perguntas?tema=${tema_atual}&modo=desafio&ranking-usuario=${rankingUsuario}`)
        const data = await response.json();
        if (response.ok) {
          // Atualiza as pontuações do usuário no tema e as perguntas no localStorage
          localStorage.setItem("pontuacoes_usuario", JSON.stringify(data["pontuacoes_usuario"]));
          localStorage.setItem("pontuacao_anterior", JSON.parse(localStorage.getItem("pontuacoes_usuario"))[tema_atual]); // Para usar na tela de resultado
          localStorage.setItem("perguntas", JSON.stringify(data["perguntas"]));

          // Analisar se pode prosseguir com o quiz de acordo com o estoque de perguntas
          const perguntas_por_dificuldade = JSON.parse(localStorage.getItem("perguntas"));
          const encerrar_quiz = deveEncerrarQuiz(perguntas_por_dificuldade, MODO_VISITANTE)
          
          // Analisa o ranking atual do usuário (ATENÇÃO, já procura ranking na função deveEncerrarQuiz, o que pode ser uma perda de eficiência aqui)
          const rankings_jogador = {};
          Object.keys(data["pontuacoes_usuario"]).forEach(tema => {
            const ranking_no_tema = obterInfoRankingAtual(tema).ranking
            rankings_jogador[tema] = ranking_no_tema;
          });
          localStorage.setItem("rankings_jogador", JSON.stringify(rankings_jogador))
        
          // Chama a tela de quiz ou exibe mensagem caso não haja perguntas disponíveis
          const perguntas_filtradas = obterPerguntasDisponiveis(data["perguntas"])
          const ha_perguntas_disponiveis = Object.values(perguntas_filtradas).some(arr => Array.isArray(arr) && arr.length > 0)

          if (ha_perguntas_disponiveis && !encerrar_quiz) {
            localStorage.removeItem("perguntas_respondidas");
            let maiorBonusTema = 0;
            if (window.bonusTemasAtuais && Array.isArray(window.bonusTemasAtuais)) {
              const bonusDoTema = window.bonusTemasAtuais.find(b => b.tema === tema_atual);
              if (bonusDoTema) maiorBonusTema = bonusDoTema.perguntas_bonus_restantes;
            }
            sessionStorage.setItem("perguntas_bonus_restantes", maiorBonusTema);
            window.location.href = `/quiz/${encodeURIComponent(slugify(tema_atual))}`;
            mensagem.style.opacity = 0;
            permitir_escolher_tema = true;
          }
          else {
            exibirMensagem(mensagem, `Você não possui perguntas disponíveis no tema ${tema_atual} no momento`, corMensagemAlerta, true, false, 'flex');
            permitir_escolher_tema = true;
            registrarLog(`Retorno - sem perguntas no tema ${tema_atual}`);
            return;
          }
        }
        else {
          tratarErrosInicioQuiz(response, data, '1');
        }
      }
      else { // modo visitante
        const response = await fetch(`/api/perguntas?tema=${encodeURIComponent(tema_atual)}&modo=desafio`);
        const data = await response.json();
        if (response.ok) {
          // 1. Elimina perguntas já respondidas individualmente pelo ID
          const idsRespondidas = JSON.parse(localStorage.getItem("visitante_respondidas") ?? "[]");
          // 2. Recupera o progresso de quantidade respondida por Tema e Dificuldade
          const progressoPorDificuldade = JSON.parse(localStorage.getItem("respondidas_visitante_por_dificuldade") ?? "{}");

          Object.keys(data.perguntas).forEach(dificuldade => {
            if (!Array.isArray(data.perguntas[dificuldade])) return;

            // Primeiro tira as que ele já respondeu nominalmente
            let perguntasDisponiveis = data.perguntas[dificuldade].filter(
              p => !idsRespondidas.includes(p.id_pergunta)
            );

            // Calcula quantas ele já respondeu neste tema/dificuldade específica
            let chaveProgresso = `${tema_atual}_${dificuldade}`;
            let jaRespondidasNesteNivel = progressoPorDificuldade[chaveProgresso] || 0;
            let limiteMaximo = cotasVisitante[dificuldade] || 0;
            if (isAdmin) limiteMaximo = 300;

            // Descobre quantas vagas ainda restam para completar a cota
            let vagasRestantes = limiteMaximo - jaRespondidasNesteNivel;

            // Se a vaga jáestiver esgotada, zera a lista dessa dificuldade
            if (vagasRestantes <= 0) {
              data.perguntas[dificuldade] = [];
            } else {
              // Caso contrário, corta o array para pegar apenas a quantidade exata que falta
              data.perguntas[dificuldade] = perguntasDisponiveis.slice(0, vagasRestantes);
            }
          });

          // Analisa se há perguntas disponíveis para prosseguir com o quiz
          const encerrar_quiz = deveEncerrarQuiz(data["perguntas"], MODO_VISITANTE);
          const haPerguntas = Object.values(data.perguntas).some(arr => arr.length > 0);
          if (!haPerguntas || encerrar_quiz) {
            exibirMensagem(mensagem, `É necessário criar uma conta para acessar mais perguntas no tema ${tema_atual}`, corMensagemAlerta, true, false, 'flex');
            permitir_escolher_tema = true;
            return;
          }
          
          // Grava as perguntas e a pontuação antes de inicar o quiz do visitante no localStorage
          localStorage.setItem("perguntas", JSON.stringify(data["perguntas"]));
          localStorage.setItem("pontuacao_anterior", JSON.parse(localStorage.getItem("pontuacoes_visitante"))[tema_atual]);
          localStorage.removeItem("perguntas_respondidas");
          
          // Analisa os rankings atuais do usuário (AQUI NÃO É NECESSÁRIO OBTER INFORMAÇÃO DE RANKING PARA TODOS OS TEMAS, MAS SÓ PARA O DO QUIZ QUE SERÁ FEITO, MUDANÇA NO FUTURO SERÁ FEITA)
          const rankings_jogador = {};
          temas_disponiveis.forEach( tema => {
            const ranking_no_tema = obterInfoRankingAtual(tema).ranking;
            rankings_jogador[tema] = ranking_no_tema;
          })
          localStorage.setItem("rankings_jogador", JSON.stringify(rankings_jogador));
          
          // Analisa os anúncios que tem apara exibir
          try {
            const resposta = await fetch("/api/obter_todos_anuncios");
            const dados = await resposta.json();
            localStorage.setItem("anuncios", JSON.stringify(dados));
          }
          catch (erro) {
            console.error("Falha ao carregar anúncios:", erro);
            localStorage.setItem("anuncios", JSON.stringify({}));
          }

          // Chama a tela de quiz
          window.location.href = `/quiz/${encodeURIComponent(slugify(tema_atual))}`;
          mensagem.style.opacity = 0;
          permitir_escolher_tema = true;
        }
        else {
          tratarErrosInicioQuiz(response, data, '2');
        }
      }
    }
    catch (error) {
      console.error("Erro ao carregar perguntas", error)
      exibirMensagem(mensagem, 'Não foi possível iniciar o quiz, tente novamente mais tarde', 'red', true, false, 'flex');
      permitir_escolher_tema = true;
      registrarLog(`Erro: ${error}`);
    }
  }

  function exibirModalPrimeiroLogin(onConcluir) {
    let escolhaEnviada = false;
    const chaveModal = `${idUsuario}modal_inicial_exibido`;
    const modal_inicial_exibido = localStorage.getItem(chaveModal);

    if (modal_inicial_exibido !== 'false') {
      if (typeof onConcluir === "function") onConcluir(); // Chama o próximo modal
      return;
    }

    registrarLog('Modal de Boas Vindas');

    function registrarEscolhaPesquisa(respostaPesquisa, prefixoMensagemErro) {
      return fetch("/api/pesquisa-primeiro-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({respostaPesquisa}),
        keepalive: true
      })
      .then(resp => {
        if (resp.status === 401) {
          redirecionarParaLogin("Sessão expirada");
          return false;
        }
        return true;
      })
      .catch(e => {
        const mensagemErro = tratarMensagemErro(e);
        registrarLog(`${prefixoMensagemErro} ${mensagemErro}`);
        console.error(prefixoMensagemErro, e);
        return true;
      });
    }

    function aplicarBloqueioBotaoPrimario() {
      btnModalPrimario.disabled = true;
      btnModalPrimario.style.cursor = "not-allowed";
      btnModalPrimario.style.opacity = "0.5";
    }

    function liberarBotaoPrimario() {
      btnModalPrimario.disabled = false;
      btnModalPrimario.style.cursor = "pointer";
      btnModalPrimario.style.opacity = "1";
    }

    function resetarEstiloBotaoPrimario() {
      btnModalPrimario.disabled = false;
      btnModalPrimario.style.cursor = "";
      btnModalPrimario.style.opacity = "";
    }

    abrirModal({
      titulo: "Bem-vindo!",
      corpoHTML: `
        <p>Nos primeiros 7 dias, você recebe <strong>+10</strong>⚡por dia (o dobro do normal) para subir nos rankings mais rapidamente.</p>
        <p style="margin-top: 18px;">O que motivou você a criar uma conta em nosso website?</p>
        <div id="opcoes-pesquisa-boas-vindas" style="display: flex; flex-direction: column; gap: 8px; margin-top: 4px;">
          <label style="cursor: pointer; margin-left: -5px">
            <input type="radio" name="motivo_cadastro" value="curiosidade_passatempo">
            Estou apenas curioso ou procurando um passatempo
          </label>
          <label style="cursor: pointer; margin-left: -5px">
            <input type="radio" name="motivo_cadastro" value="jogar_seriamente_pontos">
            Pretendo jogar seriamente e tentar subir nos rankings
          </label>
        </div>
      `,
      textoPrimario: "Enviar Resposta",
      textoSecundario: "Pular Pesquisa",
      ativarBotaoPrimario: false,
      onPrimario: async () => {
        if (escolhaEnviada) return;
        const selecionada = modal.querySelector('input[name="motivo_cadastro"]:checked');
        if (!selecionada) return;

        escolhaEnviada = true;
        msgModal.style.display = "none";
        localStorage.setItem(chaveModal, "true");
        resetarEstiloBotaoPrimario();

        const ok = registrarEscolhaPesquisa(selecionada.value, 'Erro ao salvar pesquisa de boas-vindas:');
        if (!ok) return;

        modal.classList.add("hidden");
        if (typeof onConcluir === "function") onConcluir();
      },
      onSecundario: async () => {
        msgModal.style.display = "none";
        localStorage.setItem(chaveModal, "true");
        resetarEstiloBotaoPrimario();

        if (!escolhaEnviada) {
          escolhaEnviada = true;
          const ok = registrarEscolhaPesquisa("pesquisa_pulada", "Erro ao registrar pulo da pesquisa:");
          if (!ok) return;
        }

        modal.classList.add("hidden");
        if (typeof onConcluir === "function") onConcluir();
      },
    });

    // Agora os radios já existem dentro de #modal
    aplicarBloqueioBotaoPrimario();
    modal.querySelectorAll('input[name="motivo_cadastro"]').forEach(radio => {
      radio.addEventListener("change", liberarBotaoPrimario);
    });
  }
  
  async function exibirModalEmailOuEnergia() {
    const emailNaoConfirmado = localStorage.getItem(`${idUsuario}email_confirmado`) === "false";
    const emailUsuario = localStorage.getItem("email_usuario") || "";
      
    // --- FUNÇÃO 2: Modal de Energia Baixa ---
    function exibirModalEnergiaBaixa() {
      const eIsento = idsUsuariosIsentos.includes(idUsuario); // Usuários que já responderam muitas perguntas
      const perguntasRestantesAtual = parseInt(localStorage.getItem('perguntas_restantes') || '500');
      let deveExibir = sessionStorage.getItem('exibir_modal_sem_energia') === 'true' && !eIsento && perguntasRestantesAtual == 0;
      //if (isAdmin) deveExibir = true;

      if (deveExibir) {
        // Registra na base o aparecimento do modal de energia esgotada
        registrarLog('Modal de energia baixa');
        sessionStorage.setItem('exibir_modal_sem_energia', false); // Para não exibir mais de 1 vez
        abrirModal({
          titulo: "⚡ Sua energia acabou!",
          corpoHTML: `
            <p>Adquira mais energia para continuar respondendo novas perguntas e subir no ranking.</p>
          `,
          textoPrimario: "Adquirir Energia",
          textoSecundario: "Esperar Recarga Gratuita",
          onPrimario: () => {window.location.href = "/recarga-de-energia"},
          onSecundario: () => {modal.classList.add("hidden")}
        });
      }
    }

    // --- FUNÇÃO 1: Modal de Confirmação de E-mail ---
    function exibirModalConfirmacaoEmail(onCloseCallback) {
      registrarLog("Modal de confirmação de e-mail");
      abrirModal({
        titulo: "Confirmação de e-mail pendente",
        corpoHTML: `
          Confirme o e-mail <span id="email-usuario" class="email-destaque">${emailUsuario}</span> para liberar a loja do jogo e evitar bloqueios futuros
          <br><br>
          <span style="font-size: 0.8rem">Obs: O e-mail da conta pode ser alterado na tela de opções</span>
        `,
        textoPrimario: "Fechar",
        textoSecundario: "Reenviar e-mail",
        onPrimario: () => {
          modal.classList.add("hidden");
          msgModal.style.display = "none";

          if (typeof onCloseCallback === "function") onCloseCallback();
        },
        onSecundario: () => {
          // --- CONTROLE DE FREQUÊNCIA DE REENVIO (1 vez por dia / 24 horas) ---
          const ULTIMO_ENVIO_CHAVE = `${idUsuario}ultimo_horario_email_reenviado`;
          const ultimoEnvio = localStorage.getItem(ULTIMO_ENVIO_CHAVE);
          const agora = new Date().getTime();
          const UM_DIA_EM_MS = 24 * 60 * 60 * 1000;
          const podeReenviar = !ultimoEnvio || (agora - parseInt(ultimoEnvio, 10) > UM_DIA_EM_MS);

          if (!podeReenviar) {
            msgModal.innerText = "Um e-mail de confirmação já foi enviado recentemente";
            msgModal.style.display = "block";
            msgModal.style.color = corMensagemAlerta;
            return;
          }

          msgModal.innerText = "Enviando e-mail de confirmação...";
          msgModal.style.display = "block";
          msgModal.style.color = "rgb(228, 228, 228)";

          fetch("/reenviar-email-confirmacao", {
            method: "POST",
            headers: { "Content-Type": "application/json" }
          })
          .then(res => res.json())
          .then(data => {
            if (data.success) {
              localStorage.setItem(ULTIMO_ENVIO_CHAVE, agora.toString());
              msgModal.innerText = "O e-mail de confirmação foi reenviado";
              msgModal.style.color = "lime";
            } else {
              msgModal.innerText = data.message || "Não foi possível reenviar o e-mail";
              msgModal.style.color = "red";
            }
          })
          .catch(() => {
            msgModal.innerText = "Erro de comunicação com o servidor";
            msgModal.style.color = "red";
          });
        }
      });
    }

    // --- FLUXO PRINCIPAL ---
    try {
      // --- CONTROLE DE FREQUÊNCIA DO MODAL DE E-MAIL (1 vez por dia) ---
      const CHAVE_TEMPO_AVISO_EMAIL = `${idUsuario}ultimo_horario_aviso_email_exibido`;
      let ultimoAvisoEmail = localStorage.getItem(CHAVE_TEMPO_AVISO_EMAIL);
      //if (isAdmin) ultimoAvisoEmail = null;
      const agora = new Date().getTime();
      const UM_DIA_EM_MS = 24 * 60 * 60 * 1000; // 24 horas

      // Deve exibir se o e-mail NÃO está confirmado e (nunca apareceu OU já passou 1 dia)
      const deveExibirAvisoEmail = emailNaoConfirmado && (!ultimoAvisoEmail || (agora - parseInt(ultimoAvisoEmail) > UM_DIA_EM_MS));

      if (deveExibirAvisoEmail) {
        localStorage.setItem(CHAVE_TEMPO_AVISO_EMAIL, agora.toString());
        exibirModalConfirmacaoEmail(exibirModalEnergiaBaixa);
      } else {
        exibirModalEnergiaBaixa();
      }
    } catch (e) {
      console.error("Erro ao tentar gerenciar modais de entrada", e);
    }
  }

  function exibirModalRegistroVisitante(marco) {
    abrirModal({
      titulo: `Você atingiu o marco de ${marco} perguntas 🎯`,
      corpoHTML: `
      Considere se registrar para obter as seguintes vantagens:
        <ul>
          <li>📚 Acesso a mais de 1500 perguntas</li>
          <li>🏆 Pontuações e rankings salvos</li>
          <li>⭐ Revisão com perguntas favoritadas</li>
          <li>📩 Notificações por e-mail de novidades</li>
        </ul>
      `,
      textoPrimario: "Continuar como visitante",
      textoSecundario: "Criar uma conta",
      onPrimario: () => {
        localStorage.setItem(`modal_registro_fechado_${marco}`, "true");
        modal.classList.add("hidden");
      },
      onSecundario: async () => {
        sessionStorage.setItem("ir_para_aba_registro", true);
        registrarLog('Modal de Registro -> Registro');
        window.location.href = "/";
      }
    });
  }

  function animarAtualizacaoEnergia(data) {
    let valorInicial = data.perguntas_restantes - (data.energia_ganha || 0);
    if (valorInicial < 0) valorInicial = 0;

    if (perguntas_restantes) {
      localStorage.setItem('perguntas_restantes', data.perguntas_restantes);
      perguntas_restantes.textContent = `${valorInicial}/${maxEnergiaUsuarios}`;
    }

    const elBonus = document.getElementById('energia-bonus');
    if (elBonus) {
      const ganho = data.energia_ganha ? `+${data.energia_ganha}` : ''; 
      elBonus.textContent = ganho;
      elBonus.style.opacity = '1';
      elBonus.style.display = 'inline';

      setTimeout(() => {
        let duracaoTotal = 2000; // Ajuste o tempo total aqui se quiser mais lento/rápido
        let passos = Math.abs(data.perguntas_restantes - valorInicial);
        if (passos === 0) passos = 1;
        let intervaloTempo = Math.max(Math.floor(duracaoTotal / passos), 60);
        
        let valorAtual = valorInicial;
        let timerContagem = setInterval(() => {
          if (valorAtual < data.perguntas_restantes) {
            valorAtual++;
          } else if (valorAtual > data.perguntas_restantes) {
            valorAtual--;
          }

          if (perguntas_restantes) {
            perguntas_restantes.textContent = `${valorAtual}/${maxEnergiaUsuarios}`;
          }

          if (valorAtual === data.perguntas_restantes) {
            clearInterval(timerContagem);

            setTimeout(() => {
              elBonus.style.opacity = '0';
              setTimeout(() => {
                elBonus.style.display = 'none';
              }, 800);
            }, 3000);
          }
        }, intervaloTempo);
      }, 1000); // 1 segundo de espera antes de subir os números
    }
  }

  function sincronizarEnergiaUsuario(paginaHomeCarregada, logPrefixo = "") {
    const hoje = new Date().toLocaleDateString('en-CA');
    if (!paginaHomeCarregada) {
      if (document.visibilityState !== 'visible') return;
      const ultimaDataVerificada = localStorage.getItem('ultima_data_verificacao');
      if (ultimaDataVerificada === hoje) return;
      localStorage.setItem('ultima_data_verificacao', hoje);
    }

    fetchAutenticado('/api/recarregar_energia_usuario', {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' }
    })
    .then(response => {
      if (response.status === 401) {
        redirecionarParaLogin("Sessão expirada");
        return null;
      } // ATENÇÃO: Talvez não precise disto mais usando agora o fetchAutenticado
      return response.json();
    })
    .then(data => {
      if (!data) return;

      if (data.success) {
        localStorage.setItem(`${idUsuario}email_confirmado`, data.email_confirmado);
        if (!paginaHomeCarregada) localStorage.setItem('ultima_data_verificacao', hoje);
        animarAtualizacaoEnergia(data);
        atualizarBadgesBonus(data.bonus_energia);
        window.bonusTemasAtuais = data.bonus_energia;
        if (paginaHomeCarregada) permitir_escolher_tema = true;
      } else {
        registrarLog(`${logPrefixo}.1 Erro na requisição de energia: ${data.erro}`);
        console.error("Não foi possível atualizar a energia:", data.message || data);
      }

      if (paginaHomeCarregada) {
        const podeExibirInicial = localStorage.getItem(`${idUsuario}modal_inicial_exibido`) === "false";
        if (podeExibirInicial) {exibirModalPrimeiroLogin(() => {exibirModalEmailOuEnergia()});
        } else exibirModalEmailOuEnergia();
      }
    })
    .catch(error => {
      const mensagemErro = tratarMensagemErro(error);
      registrarLog(`${logPrefixo}.2 Erro na requisição de energia: ${mensagemErro}`);
      console.error("Erro na requisição de energia:", error);
    });
  }

  // Consulta recarga de energia
  if (!MODO_VISITANTE){
    setInterval(() => sincronizarEnergiaUsuario(false, '2'), 5000);
    sincronizarEnergiaUsuario(true, '1');
  }
  registrarLog('Home');

  // Adiciona áudio no clique dos botões
  if (btnModalPrimario) {
    btnModalPrimario.addEventListener("click", () => playSound("click"));
  }
  if (btnModalSecundario) {
    btnModalSecundario.addEventListener("click", () => playSound("click"));
  }
  // Carrega as regras de pontuações do jogo
  let data;
  try {
    const response = await fetch("/api/regras_pontuacao");
    data = await response.json();

    if (data.success) {
      localStorage.setItem("regras_pontuacao", JSON.stringify(data.regras_pontuacao));
    };
  }
  catch(e) {
    console.error("Erro ao carregar regras de pontuação", e);
  };
  // Implementa a função de clique no botão de perfil
  if (btn_perfil) {
    btn_perfil.addEventListener("click", async () => {
      playSound("click");
      window.location.href = "/perfil";
    });
  };
  // Implementa a função de clique no botão de opções
  if (btn_opcoes) {
    btn_opcoes.addEventListener("click", async () => {
      playSound("click");
      window.location.href = "/opcoes";
    });
  };
  // Implementa a função de clique no botão de pesquisa
  if (btn_pesquisa) {
    btn_pesquisa.addEventListener("click", async () => {
      playSound("click");
      window.location.href = "/pesquisa";
    });
  };
  // Implementa a função de clique no botão de doações
  if (btn_doacoes) {
    btn_doacoes.addEventListener("click", async () => {
      playSound("click");
      window.location.href = "/recarga-de-energia";
    });
  };
  // Implementa a função de clique no botão de logout
  if (btn_logout) {
    btn_logout.addEventListener("click", async () => {
        playSound("click");
        registrarLog('Home -> Login');
        window.location.href = "/";
      });
  };
  // Implementa a função de ir para a página home
  document.getElementById("link-home").addEventListener("click", async (e) => {
    e.preventDefault();
    window.location.href = "/home";
  });
  // Implementa a função de clique nos temas
  document.querySelectorAll(".card").forEach(card => {
    card.addEventListener("click", iniciarQuiz);
  });
  // Define o nome de usuário e a quantidade de perguntas restantes para responder
  if (MODO_VISITANTE) {
    userName.textContent = "Visitante";
    perguntas_restantes.textContent = `${localStorage.getItem("perguntas_restantes_visitante")}/${maxEnergiaParaVisitantes}`;
    permitir_escolher_tema = true;

    // Decide se deve exibir modal para convidar a fazer registro
    const respondidas = JSON.parse(localStorage.getItem("visitante_respondidas"));
    const totalRespondidas = (respondidas?.length || 0);

    const MARCO = 10;
    const marcoAtual = Math.floor(totalRespondidas / MARCO) * MARCO;
    const chaveRecusa = `modal_registro_fechado_${marcoAtual}`;

    if (totalRespondidas >= 10 && !localStorage.getItem(chaveRecusa)) {
      exibirModalRegistroVisitante(marcoAtual);
    };
  }
  else {
    userName.textContent = localStorage.getItem("nome_usuario");
  }
})
