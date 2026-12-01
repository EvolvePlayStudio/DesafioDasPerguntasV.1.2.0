export function tratarMensagemErro(e) {
  const mensagemErro = e instanceof Error 
    ? e.stack || e.message 
    : typeof e === 'object' ? JSON.stringify(e) : String(e);
  return mensagemErro
}