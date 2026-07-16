window.ValutazioneMethods = window.ValutazioneMethods || {};

window.ValutazioneMethods.patrimoniale = {
  calcolaSemplice: (pnContabile, rettificheAttivo = [], rettifichePassivo = []) => {
    // pnContabile: Valore del Patrimonio Netto contabile
    // rettificheAttivo: Array di oggetti { nome: string, valore: number } (es. plusvalenze +, minusvalenze -)
    // rettifichePassivo: Array di oggetti { nome: string, valore: number } (es. tfr +, debiti -)
    
    let totaleRettificheAttivo = rettificheAttivo.reduce((acc, curr) => acc + curr.valore, 0);
    // Rettifiche passivo (es. fondi rischi, debiti non stanziati): vengono sottratte dal PN.
    let totaleRettifichePassivo = rettifichePassivo.reduce((acc, curr) => acc + curr.valore, 0);
    
    const kPrimo = pnContabile + totaleRettificheAttivo - totaleRettifichePassivo;
    
    return {
      pnContabile,
      totaleRettificheAttivo,
      totaleRettifichePassivo,
      kPrimo
    };
  },

  calcolaComplesso: (kPrimo, intangibili = [], surplusAsset = 0) => {
    // kPrimo: Valore ottenuto dal calcolaSemplice
    // intangibili: Array di oggetti { nome: string, valore: number } (es. brand, portafoglio clienti)
    // surplusAsset: Asset non operativi da liquidare
    
    let totaleIntangibili = intangibili.reduce((acc, curr) => acc + curr.valore, 0);
    
    const w = kPrimo + totaleIntangibili + surplusAsset;
    
    return {
      kPrimo,
      totaleIntangibili,
      surplusAsset,
      w
    };
  }
};
