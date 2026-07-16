window.ValutazioneMethods = window.ValutazioneMethods || {};

window.ValutazioneMethods.multipli = {
  calcolaMultipli: (datiAzienda, multipliMercato, dlom = 0, surplusAsset = 0) => {
    // datiAzienda: { ebitda, ebit, ricavi, utile, pn, pfn }
    // multipliMercato: { evEbitda, evEbit, evRicavi, pE, pBv }
    // dlom: Discount for Lack of Marketability (decimale, es. 0.25)
    // surplusAsset: Asset non operativi
    
    const risultati = [];
    let sommaEquity = 0;
    let validMethodsCount = 0;
    
    // EV / EBITDA
    if (datiAzienda.ebitda > 0 && multipliMercato.evEbitda > 0) {
      const ev = datiAzienda.ebitda * multipliMercato.evEbitda;
      const equity = ev - datiAzienda.pfn + surplusAsset;
      const equityScontato = equity * (1 - dlom);
      risultati.push({ multiplo: 'EV/EBITDA', tipo: 'Asset Side', ev, equity, equityScontato });
      sommaEquity += equityScontato;
      validMethodsCount++;
    }
    
    // EV / EBIT
    if (datiAzienda.ebit > 0 && multipliMercato.evEbit > 0) {
      const ev = datiAzienda.ebit * multipliMercato.evEbit;
      const equity = ev - datiAzienda.pfn + surplusAsset;
      const equityScontato = equity * (1 - dlom);
      risultati.push({ multiplo: 'EV/EBIT', tipo: 'Asset Side', ev, equity, equityScontato });
      sommaEquity += equityScontato;
      validMethodsCount++;
    }
    
    // EV / Fatturato (Ricavi)
    if (datiAzienda.ricavi > 0 && multipliMercato.evRicavi > 0) {
      const ev = datiAzienda.ricavi * multipliMercato.evRicavi;
      const equity = ev - datiAzienda.pfn + surplusAsset;
      const equityScontato = equity * (1 - dlom);
      risultati.push({ multiplo: 'EV/Ricavi', tipo: 'Asset Side', ev, equity, equityScontato });
      sommaEquity += equityScontato;
      validMethodsCount++;
    }
    
    // P / E (Prezzo / Utile)
    if (datiAzienda.utile > 0 && multipliMercato.pE > 0) {
      const equity = datiAzienda.utile * multipliMercato.pE;
      const ev = equity + datiAzienda.pfn - surplusAsset;
      const equityScontato = equity * (1 - dlom);
      risultati.push({ multiplo: 'P/E', tipo: 'Equity Side', ev, equity, equityScontato });
      sommaEquity += equityScontato;
      validMethodsCount++;
    }
    
    // P / BV (Prezzo / Patrimonio Netto)
    if (datiAzienda.pn > 0 && multipliMercato.pBv > 0) {
      const equity = datiAzienda.pn * multipliMercato.pBv;
      const ev = equity + datiAzienda.pfn - surplusAsset;
      const equityScontato = equity * (1 - dlom);
      risultati.push({ multiplo: 'P/BV', tipo: 'Equity Side', ev, equity, equityScontato });
      sommaEquity += equityScontato;
      validMethodsCount++;
    }
    
    // Calcolo MEDIANA (più robusta della media per gli outlier)
    const valori = risultati.map(r => r.equityScontato).sort((a, b) => a - b);
    let mediana = 0;
    if (valori.length > 0) {
      const mid = Math.floor(valori.length / 2);
      mediana = valori.length % 2 !== 0
        ? valori[mid]
        : (valori[mid - 1] + valori[mid]) / 2;
    }
    const equityMedio = validMethodsCount > 0 ? sommaEquity / validMethodsCount : 0;

    return {
      risultati,
      equityMedio,    // Media (per compatibilità)
      mediana         // Mediana (più robusta)
    };
  }
};
