window.ValutazioneMethods = window.ValutazioneMethods || {};

window.ValutazioneMethods.dcf = {
  calcolaDCF: (proiezioniFlussi, wacc, g, pfn, minoranze = 0, surplusAsset = 0) => {
    // proiezioniFlussi: Array di oggetti { nopat, ammortamenti, deltaCcn, capex } per n anni
    // wacc: WACC (decimale)
    // g: Tasso di crescita terminale (decimale)
    // pfn: Posizione Finanziaria Netta
    
    let pvFlussi_totale = 0;
    const risultatiAnnui = [];
    
    for (let i = 0; i < proiezioniFlussi.length; i++) {
      const f = proiezioniFlussi[i];
      const ofcf = f.nopat + f.ammortamenti - f.deltaCcn - f.capex;
      
      const fattoreSconto = Math.pow(1 + wacc, i + 0.5); // Mid-Year Convention
      const pvOfcf = ofcf / fattoreSconto;
      
      pvFlussi_totale += pvOfcf;
      
      risultatiAnnui.push({
        anno: i + 1,
        ofcf,
        pvOfcf
      });
    }
    
    const ultimoFlusso = risultatiAnnui[risultatiAnnui.length - 1].ofcf;
    const tv = (ultimoFlusso * (1 + g)) / (wacc - g);
    const pvTv = tv / Math.pow(1 + wacc, proiezioniFlussi.length);
    
    const enterpriseValue = pvFlussi_totale + pvTv;
    const equityValue = enterpriseValue - pfn - minoranze + surplusAsset;
    
    return {
      risultatiAnnui,
      pvFlussi_totale,
      tv,
      pvTv,
      enterpriseValue,
      equityValue
    };
  }
};
