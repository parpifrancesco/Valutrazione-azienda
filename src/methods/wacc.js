window.ValutazioneMethods = window.ValutazioneMethods || {};

window.ValutazioneMethods.wacc = {
  // Calcolo Costo dell'Equity (Ke) con CAPM
  calcolaKe: (r0, premioRischio, beta) => {
    // r0: tasso risk-free (in decimale, es. 0.035 per 3.5%)
    // premioRischio: (rm - r0) (in decimale, es. 0.055 per 5.5%)
    // beta: coefficiente beta
    return r0 + (premioRischio * beta);
  },

  // Calcolo WACC
  calcolaWACC: (kd, t, rapportoDebito, ke) => {
    // kd: costo del debito (decimale)
    // t: aliquota fiscale (decimale)
    // rapportoDebito: D/(D+E) (decimale)
    // ke: costo dell'equity (decimale)
    const costoDebitoNetto = kd * (1 - t);
    const quotaDebito = rapportoDebito;
    const quotaEquity = 1 - rapportoDebito;
    
    const componenteDebito = costoDebitoNetto * quotaDebito;
    const componenteEquity = ke * quotaEquity;
    
    return componenteDebito + componenteEquity;
  }
};
