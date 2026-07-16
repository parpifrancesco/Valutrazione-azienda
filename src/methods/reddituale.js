window.ValutazioneMethods = window.ValutazioneMethods || {};

window.ValutazioneMethods.reddituale = {
  // Calcolo Reddito Medio Normalizzato
  calcolaRedditoMedio: (redditiNormalizzati) => {
    // redditiNormalizzati: Array dei redditi normalizzati, ordinati dal più vecchio al più recente (es. [-2, -1, 0])
    // Pesi raccomandati: 1, 2, 3
    if (redditiNormalizzati.length !== 3) {
      // Fallback a media aritmetica semplice se non abbiamo i 3 anni perfetti
      const sum = redditiNormalizzati.reduce((acc, val) => acc + val, 0);
      return sum / redditiNormalizzati.length;
    }
    const [r_2, r_1, r_0] = redditiNormalizzati;
    return (1 * r_2 + 2 * r_1 + 3 * r_0) / 6;
  },

  // Valutazione Rendita Illimitata
  calcolaIllimitata: (rMedio, ke) => {
    return rMedio / ke;
  },

  // Valutazione Rendita Limitata a n anni
  calcolaLimitata: (rMedio, ke, n) => {
    const fattoreAttualizzazione = (Math.pow(1 + ke, n) - 1) / (ke * Math.pow(1 + ke, n));
    return rMedio * fattoreAttualizzazione;
  },

  // Valutazione con Crescita (Gordon)
  calcolaCrescita: (rMedio, ke, g) => {
    if (ke <= g) return 0; // Evita divisione per zero o valori negativi
    return rMedio / (ke - g);
  }
};
