window.ValutazioneMethods = window.ValutazioneMethods || {};

window.ValutazioneMethods.misto = {
  calcolaMisto: (kPrimo, rMedio, i, iPrimo, n, surplusAsset = 0) => {
    // kPrimo: Valore patrimoniale semplice
    // rMedio: Reddito medio normalizzato
    // i: Tasso di rendimento normale del capitale proprio
    // iPrimo: Tasso di attualizzazione dei sovraredditi (tipicamente > i)
    // n: Orizzonte temporale (anni, es. 3-5)
    // surplusAsset: Asset non operativi
    
    const rendimentoNormale = i * kPrimo;
    const sovraReddito = rMedio - rendimentoNormale;
    
    const fattoreAttualizzazione = (Math.pow(1 + iPrimo, n) - 1) / (iPrimo * Math.pow(1 + iPrimo, n));
    const avviamento = sovraReddito * fattoreAttualizzazione;
    
    const w = kPrimo + avviamento + surplusAsset;
    
    return {
      rendimentoNormale,
      sovraReddito,
      fattoreAttualizzazione,
      avviamento,
      w
    };
  }
};
