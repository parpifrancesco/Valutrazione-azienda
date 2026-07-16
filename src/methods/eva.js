window.ValutazioneMethods = window.ValutazioneMethods || {};

window.ValutazioneMethods.eva = {
  // proiezioniFlussi: Array di oggetti flusso per i prossimi n anni (nopat, capex, ammortamenti, deltaCcn)
  // ci0:  Capitale Investito Iniziale (CIN)
  // wacc: WACC (decimale)
  // g:    Tasso di crescita terminale (decimale)
  // pfn:  Posizione Finanziaria Netta (Debiti Finanziari Netti)
  // surplusAsset: Asset non operativi
  calcolaEVA: (proiezioniFlussi, ci0, wacc, g, pfn, surplusAsset = 0) => {

    let capitaleInvestito = ci0;
    const risultatiAnnui = [];
    let pvEVA_totale = 0;

    for (let i = 0; i < proiezioniFlussi.length; i++) {
      const f = proiezioniFlussi[i];
      const nopat = f.nopat || 0;
      const roic = capitaleInvestito > 0 ? nopat / capitaleInvestito : 0;

      // EVA = NOPAT - Costo Opportunità del Capitale = NOPAT - (WACC × CI)
      const eva = nopat - (wacc * capitaleInvestito);
      
      // Mid-Year Convention: i + 0.5
      const pvEVA = eva / Math.pow(1 + wacc, i + 0.5);
      pvEVA_totale += pvEVA;

      risultatiAnnui.push({
        anno: i + 1,
        capitaleInvestito,
        nopat,
        roic,
        eva,
        pvEVA
      });
      
      // Aggiornamento del Capitale Investito per l'anno successivo
      capitaleInvestito += ((f.capex || 0) + (f.deltaCcn || 0) - (f.ammortamenti || 0));
    }

    // Terminal Value EVA
    const ultimoEVA = risultatiAnnui[risultatiAnnui.length - 1].eva;
    // Validazione: g deve essere < wacc
    const tvEVA = (wacc > g) ? (ultimoEVA * (1 + g)) / (wacc - g) : 0;
    const pvTerminalValue = tvEVA / Math.pow(1 + wacc, proiezioniFlussi.length);

    // Enterprise Value = CI0 + PV(EVA) + PV(TV)
    const enterpriseValue = ci0 + pvEVA_totale + pvTerminalValue;
    const equityValue = enterpriseValue - pfn + surplusAsset;

    return {
      risultatiAnnui,
      pvEVA_totale,
      tvEVA,
      pvTerminalValue,
      enterpriseValue,
      equityValue
    };
  }
};
