const { useState, useEffect } = window.React;

window.MethodsSelection = function MethodsSelection({ setCurrentPage }) {
  const [metodoPrincipale, setMetodoPrincipale] = useState('misto');
  const [metodiControllo, setMetodiControllo] = useState(['dcf']);
  const [redditualeVariante, setRedditualeVariante] = useState('crescita');
  const [notePerito, setNotePerito] = useState({});

  const opzioni = [
    { id: 'patrimoniale', label: 'Metodo Patrimoniale (Semplice/Complesso)', desc: "Fonda il valore dell'azienda sul patrimonio rettificato ai valori correnti di mercato. Richiede inserimento rettifiche in Tab B." },
    { id: 'reddituale', label: 'Metodo Reddituale', desc: "Il valore dipende dalla capacità di produrre redditi futuri. Capitalizza il reddito medio normalizzato (inserito in Tab D)." },
    { id: 'misto', label: 'Metodo Misto Patrimoniale-Reddituale', desc: "Combina il patrimonio rettificato con il valore dell'avviamento (sovraredditi attesi). Tasso i' configurabile in Tab C." },
    { id: 'eva', label: 'Metodo EVA (Economic Value Added)', desc: "Misura la creazione di valore: EVA = NOPAT - (WACC × CIN). Richiede flussi previsionali in Tab E." },
    { id: 'dcf', label: 'Metodo DCF (Discounted Cash Flow)', desc: "Valore attuale dei flussi di cassa operativi futuri. Richiede flussi previsionali in Tab E." },
    { id: 'multipli', label: 'Metodo dei Multipli', desc: "Valutazione relativa per analogia con comparabili quotate (EV/EBITDA, P/E, ecc.). Richiede multipli di mercato in Tab C." }
  ];

  const variantiReddituale = [
    { id: 'crescita', label: 'Con crescita (Gordon Growth)', desc: 'W = R / (Ke - g). Presuppone crescita perpetua del reddito.' },
    { id: 'illimitata', label: 'Rendita illimitata', desc: 'W = R / Ke. Reddito costante perpetuo senza crescita.' },
    { id: 'limitata', label: 'Rendita limitata (n anni)', desc: 'W = R × a(n,Ke). Attualizza il reddito per un orizzonte finito di n anni.' },
  ];

  const handleControlloToggle = (id) => {
    setMetodiControllo(prev =>
      prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]
    );
  };

  const handleNoteChange = (metodo, testo) => {
    setNotePerito(prev => ({ ...prev, [metodo]: testo }));
  };

  const handleSave = () => {
    if (metodoPrincipale && metodiControllo.length > 0) {
      window.ValutazioneDB.saveActiveProjectData('metodi', {
        principale: metodoPrincipale,
        controllo: metodiControllo,
        redditualeVariante,
        notePerito
      });
      setCurrentPage('results');
    } else {
      alert("Seleziona almeno un metodo principale e un metodo di controllo.");
    }
  };

  useEffect(() => {
    const project = window.ValutazioneDB.getActiveProject();
    if (project && project.metodi) {
      setMetodoPrincipale(project.metodi.principale);
      setMetodiControllo(project.metodi.controllo);
      if (project.metodi.redditualeVariante) setRedditualeVariante(project.metodi.redditualeVariante);
      if (project.metodi.notePerito) setNotePerito(project.metodi.notePerito);
    }
  }, []);

  const usaReddituale = metodoPrincipale === 'reddituale' || metodiControllo.includes('reddituale');

  return (
    <div className="space-y-6 animate-in fade-in">
      <div>
        <h2 className="text-3xl font-bold text-darkBlue">Selezione Metodi</h2>
        <p className="text-gray-600 mt-1">Scegli la metodologia di valutazione principale e i metodi di controllo.</p>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-grayBorder">
        <h3 className="text-xl font-bold text-midBlue mb-4">Metodo Principale</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {opzioni.map(opt => (
            <div
              key={opt.id}
              onClick={() => setMetodoPrincipale(opt.id)}
              className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${metodoPrincipale === opt.id ? 'border-accent bg-orange-50' : 'border-gray-200 hover:border-midBlue'}`}
            >
              <div className="flex items-center space-x-2 mb-2">
                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${metodoPrincipale === opt.id ? 'border-accent' : 'border-gray-300'}`}>
                  {metodoPrincipale === opt.id && <div className="w-2 h-2 bg-accent rounded-full"></div>}
                </div>
                <h4 className="font-bold text-darkBlue">{opt.label}</h4>
              </div>
              <p className="text-sm text-gray-600 ml-6">{opt.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-grayBorder">
        <h3 className="text-xl font-bold text-midBlue mb-4">Metodi di Controllo</h3>
        <p className="text-sm text-gray-500 mb-4">Seleziona uno o più metodi per confermare la bontà della valutazione principale.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {opzioni.filter(opt => opt.id !== metodoPrincipale).map(opt => (
            <div
              key={opt.id}
              onClick={() => handleControlloToggle(opt.id)}
              className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${metodiControllo.includes(opt.id) ? 'border-midBlue bg-lightBlue/30' : 'border-gray-200 hover:border-gray-300'}`}
            >
              <div className="flex items-center space-x-2 mb-2">
                <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${metodiControllo.includes(opt.id) ? 'bg-midBlue border-midBlue' : 'border-gray-300'}`}>
                  {metodiControllo.includes(opt.id) && (
                    <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </div>
                <h4 className="font-bold text-darkBlue">{opt.label}</h4>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Varianti Metodo Reddituale — P0.5 */}
      {usaReddituale && (
        <div className="bg-white p-6 rounded-xl shadow-sm border-2 border-midBlue/30">
          <h3 className="text-lg font-bold text-midBlue mb-2">Variante Metodo Reddituale</h3>
          <p className="text-sm text-gray-500 mb-4">Seleziona la formula da applicare per il calcolo del metodo reddituale.</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {variantiReddituale.map(v => (
              <div
                key={v.id}
                onClick={() => setRedditualeVariante(v.id)}
                className={`p-3 rounded-lg border-2 cursor-pointer transition-all ${redditualeVariante === v.id ? 'border-accent bg-orange-50' : 'border-gray-200 hover:border-midBlue'}`}
              >
                <div className="flex items-center space-x-2 mb-1">
                  <div className={`w-3 h-3 rounded-full border-2 flex-shrink-0 ${redditualeVariante === v.id ? 'border-accent bg-accent' : 'border-gray-300'}`}></div>
                  <h4 className="font-semibold text-darkBlue text-sm">{v.label}</h4>
                </div>
                <p className="text-xs text-gray-500 ml-5">{v.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Note del Perito — P1.8 */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-grayBorder">
        <h3 className="text-lg font-bold text-midBlue mb-2">Note del Perito</h3>
        <p className="text-sm text-gray-500 mb-4">Inserisci le motivazioni della scelta metodologica (richieste dalla prassi OIV). Saranno incluse nella relazione finale.</p>
        <div className="space-y-3">
          {[metodoPrincipale, ...metodiControllo].filter(Boolean).map(m => (
            <div key={m}>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Note — Metodo {m.toUpperCase()}</label>
              <textarea
                value={notePerito[m] || ''}
                onChange={e => handleNoteChange(m, e.target.value)}
                placeholder={`Motiva la scelta del metodo ${m} per questa valutazione...`}
                className="w-full border border-gray-300 rounded p-2 text-sm h-20 focus:ring-2 focus:ring-midBlue outline-none"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end pt-4">
        <button onClick={handleSave} className="px-6 py-3 bg-midBlue text-white font-bold rounded shadow hover:bg-darkBlue transition">
          Calcola Risultati
        </button>
      </div>
    </div>
  );
};
