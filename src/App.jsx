const { useState, useEffect } = window.React;

window.ValutazioneDB = {
  getProjects: () => JSON.parse(localStorage.getItem('valutazioneApp_projects') || '{}'),
  saveProjects: (p) => {
    try {
      localStorage.setItem('valutazioneApp_projects', JSON.stringify(p));
    } catch (e) {
      alert("Errore critico: Spazio di archiviazione esaurito o bloccato (es. limite di 5MB del browser). I dati non sono stati salvati. Elimina alcuni vecchi progetti o snapshot per liberare spazio.");
      console.error("Errore salvataggio localStorage:", e);
    }
  },
  getActiveId: () => localStorage.getItem('valutazioneApp_activeId'),
  setActiveId: (id) => localStorage.setItem('valutazioneApp_activeId', id),
  
  getActiveProject: () => {
    const id = window.ValutazioneDB.getActiveId();
    if (!id) return null;
    return window.ValutazioneDB.getProjects()[id] || null;
  },
  saveActiveProjectData: (dataKey, dataValue) => {
    const id = window.ValutazioneDB.getActiveId();
    if (!id) return;
    const projects = window.ValutazioneDB.getProjects();
    if (!projects[id]) return;
    projects[id][dataKey] = dataValue;
    projects[id].lastModified = new Date().toISOString();
    
    if (dataKey === 'data' && dataValue.azienda && dataValue.azienda.ragioneSociale) {
      projects[id].name = dataValue.azienda.ragioneSociale;
    }
    window.ValutazioneDB.saveProjects(projects);
  },
  createProject: (name) => {
    const id = 'proj_' + Date.now();
    const projects = window.ValutazioneDB.getProjects();
    projects[id] = {
      id,
      name: name || 'Nuova Valutazione',
      createdAt: new Date().toISOString(),
      lastModified: new Date().toISOString(),
      data: {
        azienda: { ragioneSociale: name || '', settore: '', dataRiferimento: '', descrizione: '' },
        bilancio: { immateriali: 0, materiali: 0, rimanenze: 0, crediti: 0, liquide: 0, pnContabile: 0, tfr: 0, debitiFinanziari: 0, debitiCommerciali: 0, rettificheAttivo: [], rettifichePassivo: [], intangibili: [], surplusAsset: 0 },
        parametri: { r0: 3.5, premioRischio: 5.5, beta: 1.10, kd: 4.5, t: 27.9, rapportoDebito: 40, g: 2.0, n: 3, dlom: 20 }
      },
      metodi: null
    };
    window.ValutazioneDB.saveProjects(projects);
    window.ValutazioneDB.setActiveId(id);
    return id;
  },
  saveSnapshot: (label) => {
    const id = window.ValutazioneDB.getActiveId();
    if (!id) return;
    const projects = window.ValutazioneDB.getProjects();
    if (!projects[id]) return;
    if (!projects[id].snapshots) projects[id].snapshots = [];
    const project = projects[id];
    projects[id].snapshots.push({
      id: 'snap_' + Date.now(),
      label: label || new Date().toLocaleString('it-IT'),
      createdAt: new Date().toISOString(),
      data: JSON.parse(JSON.stringify(project.data || {})),
      metodi: JSON.parse(JSON.stringify(project.metodi || {}))
    });
    window.ValutazioneDB.saveProjects(projects);
  },
  getSnapshots: () => {
    const project = window.ValutazioneDB.getActiveProject();
    return project ? (project.snapshots || []) : [];
  },
  deleteSnapshot: (snapId) => {
    const id = window.ValutazioneDB.getActiveId();
    if (!id) return;
    const projects = window.ValutazioneDB.getProjects();
    if (!projects[id]) return;
    projects[id].snapshots = (projects[id].snapshots || []).filter(s => s.id !== snapId);
    window.ValutazioneDB.saveProjects(projects);
  },
  deleteProject: (id) => {
    const projects = window.ValutazioneDB.getProjects();
    delete projects[id];
    window.ValutazioneDB.saveProjects(projects);
    if (window.ValutazioneDB.getActiveId() === id) {
      window.ValutazioneDB.setActiveId('');
    }
  }
};

function Sidebar({ currentPage, setCurrentPage }) {
  const [activeId, setActiveId] = useState(window.ValutazioneDB.getActiveId());

  useEffect(() => {
    // Polling semplice per aggiornare la sidebar se cambia l'ID attivo
    const interval = setInterval(() => {
      setActiveId(window.ValutazioneDB.getActiveId());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const menuItems = [
    { id: 'dashboard', icon: 'LayoutDashboard', label: 'Dashboard' },
    { id: 'input', icon: 'Database', label: 'Inserimento Dati' },
    { id: 'methods', icon: 'Calculator', label: 'Selezione Metodi' },
    { id: 'results', icon: 'BarChart2', label: 'Risultati' },
    { id: 'export', icon: 'FileText', label: 'Relazione & Export' },
  ];

  const handleTermina = () => {
    window.ValutazioneDB.setActiveId('');
    setCurrentPage('dashboard');
  };

  return (
    <div className="w-64 bg-darkBlue text-white h-screen fixed left-0 top-0 shadow-xl flex flex-col">
      <div className="p-6 border-b border-midBlue">
        <h1 className="text-2xl font-bold text-accent">ValutazioneApp</h1>
        <p className="text-xs text-lightBlue mt-1">Piattaforma Professionale</p>
      </div>
      <nav className="flex-1 p-4 space-y-2">
        {menuItems.map(item => {
          // Disabilita i menu se non c'è un progetto attivo
          const isDisabled = item.id !== 'dashboard' && !activeId;
          return (
            <button
              key={item.id}
              onClick={() => !isDisabled && setCurrentPage(item.id)}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors text-left ${
                currentPage === item.id 
                  ? 'bg-midBlue text-white font-semibold' 
                  : isDisabled ? 'text-gray-600 cursor-not-allowed' : 'text-gray-300 hover:bg-midBlue/50 hover:text-white'
              }`}
              disabled={isDisabled}
            >
              <i data-lucide={item.icon} className="w-5 h-5"></i>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
      {activeId && (
        <div className="p-4">
          <button onClick={handleTermina} className="w-full flex items-center justify-center space-x-2 px-4 py-2 border border-red-500 text-red-500 rounded hover:bg-red-500 hover:text-white transition">
            <i data-lucide="x-circle" className="w-4 h-4"></i>
            <span>Termina Valutazione</span>
          </button>
        </div>
      )}
      <div className="p-4 border-t border-midBlue text-xs text-gray-400 text-center">
        Versione 1.0 (Lancio Ufficiale)
      </div>
    </div>
  );
}

function Dashboard({ setCurrentPage }) {
  const [projects, setProjects] = useState({});
  const [activeId, setActiveId] = useState('');

  useEffect(() => {
    setProjects(window.ValutazioneDB.getProjects());
    setActiveId(window.ValutazioneDB.getActiveId() || '');
  }, []);

  const handleNuova = () => {
    const name = prompt("Inserisci il nome dell'azienda o del progetto (es. Rossi S.p.A.):");
    if (name) {
      window.ValutazioneDB.createProject(name);
      setCurrentPage('input');
    }
  };

  const handleApri = (id) => {
    window.ValutazioneDB.setActiveId(id);
    setCurrentPage('input');
  };

  const handleElimina = (id) => {
    if (confirm("Sei sicuro di voler eliminare questo progetto definitivamente?")) {
      window.ValutazioneDB.deleteProject(id);
      setProjects(window.ValutazioneDB.getProjects());
      setActiveId(window.ValutazioneDB.getActiveId() || '');
    }
  };

  const activeProject = activeId ? projects[activeId] : null;

  return (
    <div className="space-y-6 animate-in fade-in">
      <h2 className="text-3xl font-bold text-darkBlue">Dashboard</h2>
      <p className="text-gray-600">Gestisci i tuoi progetti di valutazione aziendale.</p>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
        
        {/* Card Stato Valutazione */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-grayBorder md:col-span-2">
          <h3 className="text-xl font-bold text-midBlue mb-4 flex items-center">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 mr-2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            Valutazione Corrente
          </h3>
          
          {activeProject ? (
            <div className="space-y-4">
              <div className="bg-lightBlue/30 p-4 rounded-lg border border-lightBlue">
                <p className="text-sm text-gray-500 font-semibold uppercase">Azienda in analisi</p>
                <p className="text-2xl font-black text-darkBlue">{activeProject.name}</p>
                <p className="text-sm text-gray-600 mt-1">
                  Ultima modifica: {new Date(activeProject.lastModified).toLocaleString('it-IT')}
                </p>
              </div>
              
              <div className="flex space-x-3 mt-4">
                <button 
                  onClick={() => setCurrentPage(activeProject.metodi ? 'results' : 'methods')}
                  className="px-4 py-2 bg-midBlue text-white rounded font-semibold hover:bg-darkBlue transition flex items-center">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 mr-2"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                  Riprendi Lavoro
                </button>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-gray-500 mb-4">Nessun progetto aperto. Seleziona un progetto dall'archivio o creane uno nuovo.</p>
              <button 
                onClick={handleNuova}
                className="px-4 py-2 bg-accent text-white rounded font-semibold hover:bg-orange-600 transition flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 mr-2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
                Inizia Nuova Valutazione
              </button>
            </div>
          )}
        </div>

        {/* Card Archivio Progetti */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-grayBorder space-y-4 row-span-2">
          <h3 className="text-lg font-bold text-gray-700 border-b pb-2 flex justify-between items-center">
            <span>I Miei Progetti</span>
            <button onClick={handleNuova} className="text-midBlue hover:text-darkBlue" title="Nuovo Progetto">
               <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
            </button>
          </h3>
          
          <div className="space-y-3 overflow-y-auto max-h-[400px] pr-2">
            {Object.keys(projects).length === 0 ? (
              <p className="text-sm text-gray-500">Nessun progetto in archivio.</p>
            ) : (
              Object.values(projects).sort((a,b) => new Date(b.lastModified) - new Date(a.lastModified)).map(p => (
                <div key={p.id} className={`p-3 rounded border ${activeId === p.id ? 'border-accent bg-orange-50' : 'border-gray-200 bg-gray-50'}`}>
                  <h4 className="font-bold text-darkBlue text-sm truncate">{p.name}</h4>
                  <p className="text-xs text-gray-500 mt-1">{new Date(p.lastModified).toLocaleDateString('it-IT')}</p>
                  <div className="flex justify-between mt-2">
                    <button onClick={() => handleApri(p.id)} className="text-xs font-semibold text-midBlue hover:underline">
                      {activeId === p.id ? 'Aperto' : 'Apri'}
                    </button>
                    <button onClick={() => handleElimina(p.id)} className="text-xs text-red-500 hover:underline">Elimina</button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

      {/* Snapshot del Progetto Attivo */}
      {activeId && window.ValutazioneDB.getSnapshots && window.ValutazioneDB.getSnapshots().length > 0 && (
        <div className="bg-white p-6 rounded-xl shadow-sm border border-grayBorder mt-2">
          <h3 className="text-lg font-bold text-gray-700 border-b pb-2 mb-3">Snapshot del Progetto</h3>
          <p className="text-xs text-gray-500 mb-3">Versioni salvate del progetto corrente. Crea snapshot da "Inserimento Dati".</p>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {window.ValutazioneDB.getSnapshots().map(snap => (
              <div key={snap.id} className="flex justify-between items-center bg-gray-50 p-2 rounded border border-gray-200 text-sm">
                <div>
                  <span className="font-semibold text-darkBlue">{snap.label}</span>
                  <span className="text-xs text-gray-400 ml-2">{new Date(snap.createdAt).toLocaleString('it-IT')}</span>
                </div>
                <button
                  onClick={() => {
                    if (window.confirm('Vuoi eliminare questo snapshot?')) {
                      window.ValutazioneDB.deleteSnapshot(snap.id);
                      setProjects({...window.ValutazioneDB.getProjects()});
                    }
                  }}
                  className="text-xs text-red-400 hover:text-red-600"
                >Elimina</button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function TabDatiAziendali({ data, onChange }) {
  const handleChange = (e) => {
    onChange('azienda', { ...data, [e.target.name]: e.target.value });
  };

  return (
    <div className="space-y-4 animate-in fade-in">
      <h3 className="text-xl font-bold text-midBlue border-b pb-2">Dati Aziendali</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">Ragione Sociale</label>
          <input name="ragioneSociale" value={data.ragioneSociale || ''} onChange={handleChange} type="text" className="w-full border border-grayBorder rounded p-2 focus:ring-2 focus:ring-midBlue focus:border-transparent outline-none" placeholder="Es. Rossi S.p.A." />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">Settore ATECO</label>
          <input name="settore" value={data.settore || ''} onChange={handleChange} type="text" className="w-full border border-grayBorder rounded p-2 focus:ring-2 focus:ring-midBlue focus:border-transparent outline-none" placeholder="Es. 62.01" />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">Data Riferimento</label>
          <input name="dataRiferimento" value={data.dataRiferimento || ''} onChange={handleChange} type="date" className="w-full border border-grayBorder rounded p-2 focus:ring-2 focus:ring-midBlue focus:border-transparent outline-none" />
        </div>
      </div>
      <div className="mt-6 p-4 bg-lightBlue/30 border border-midBlue/30 rounded-lg">
        <h4 className="font-semibold text-darkBlue mb-2">Descrizione (per Relazione AI)</h4>
        <textarea name="descrizione" value={data.descrizione || ''} onChange={handleChange} className="w-full border border-grayBorder rounded p-2 focus:ring-2 focus:ring-midBlue focus:border-transparent outline-none h-24" placeholder="Breve descrizione dell'azienda, storia, modello di business..."></textarea>
      </div>
    </div>
  );
}

function TabStatoPatrimoniale({ data, onChange }) {
  const handleChange = (e) => {
    onChange('bilancio', { ...data, [e.target.name]: Number(e.target.value) });
  };

  const aggiungiRettifica = (tipo) => {
    const key = tipo === 'attivo' ? 'rettificheAttivo' : 'rettifichePassivo';
    onChange('bilancio', { ...data, [key]: [...(data[key] || []), { nome: '', valore: 0 }] });
  };
  const rimuoviRettifica = (tipo, idx) => {
    const key = tipo === 'attivo' ? 'rettificheAttivo' : 'rettifichePassivo';
    onChange('bilancio', { ...data, [key]: (data[key] || []).filter((_, j) => j !== idx) });
  };
  const aggiornaRettifica = (tipo, idx, campo, val) => {
    const key = tipo === 'attivo' ? 'rettificheAttivo' : 'rettifichePassivo';
    const arr = [...(data[key] || [])];
    arr[idx] = { ...arr[idx], [campo]: campo === 'valore' ? Number(val) : val };
    onChange('bilancio', { ...data, [key]: arr });
  };

  return (
    <div className="space-y-4 animate-in fade-in">
      <h3 className="text-xl font-bold text-midBlue border-b pb-2">Stato Patrimoniale e CE</h3>
      <p className="text-gray-600 text-sm">Inserisci i valori contabili (in EUR). I totali verranno calcolati in fase di rielaborazione.</p>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* ATTIVO */}
        <div className="space-y-4 bg-white p-4 rounded-lg shadow-sm border border-grayBorder">
          <h4 className="font-bold text-darkBlue">ATTIVO</h4>
          <div>
            <label className="block text-sm font-medium text-gray-700">Immobilizzazioni Immateriali</label>
            <input type="number" name="immateriali" value={data.immateriali} onChange={handleChange} className="w-full border border-gray-300 rounded p-1.5 mt-1" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Immobilizzazioni Materiali</label>
            <input type="number" name="materiali" value={data.materiali} onChange={handleChange} className="w-full border border-gray-300 rounded p-1.5 mt-1" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Rimanenze</label>
            <input type="number" name="rimanenze" value={data.rimanenze} onChange={handleChange} className="w-full border border-gray-300 rounded p-1.5 mt-1" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Crediti Commerciali</label>
            <input type="number" name="crediti" value={data.crediti} onChange={handleChange} className="w-full border border-gray-300 rounded p-1.5 mt-1" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Disponibilità Liquide</label>
            <input type="number" name="liquide" value={data.liquide} onChange={handleChange} className="w-full border border-gray-300 rounded p-1.5 mt-1" />
          </div>
        </div>

        {/* PASSIVO */}
        <div className="space-y-4 bg-white p-4 rounded-lg shadow-sm border border-grayBorder">
          <h4 className="font-bold text-darkBlue">PASSIVO</h4>
          <div>
            <label className="block text-sm font-medium text-gray-700">Patrimonio Netto Contabile</label>
            <input type="number" name="pnContabile" value={data.pnContabile} onChange={handleChange} className="w-full border border-gray-300 rounded p-1.5 mt-1" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">TFR</label>
            <input type="number" name="tfr" value={data.tfr} onChange={handleChange} className="w-full border border-gray-300 rounded p-1.5 mt-1" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Debiti Finanziari (Banche)</label>
            <input type="number" name="debitiFinanziari" value={data.debitiFinanziari} onChange={handleChange} className="w-full border border-gray-300 rounded p-1.5 mt-1" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Debiti Commerciali</label>
            <input type="number" name="debitiCommerciali" value={data.debitiCommerciali} onChange={handleChange} className="w-full border border-gray-300 rounded p-1.5 mt-1" />
          </div>
        </div>
      </div>

      {/* Rettifiche Patrimoniali */}
      <div className="mt-6 bg-white p-4 rounded-lg shadow-sm border border-grayBorder">
        <h4 className="font-bold text-darkBlue mb-1">Rettifiche Patrimoniali (Metodo Patrimoniale)</h4>
        <p className="text-xs text-gray-500 mb-4">Rettifiche per portare le attivita ai valori di mercato. Plusvalenze positive, minusvalenze negative.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h5 className="font-semibold text-sm text-gray-700 mb-2">Rettifiche Attivo</h5>
            {(data.rettificheAttivo || []).map((r, i) => (
              <div key={i} className="flex space-x-2 mb-2 items-center">
                <input type="text" placeholder="Es. Plusvalenza immobile" value={r.nome}
                  onChange={e => aggiornaRettifica('attivo', i, 'nome', e.target.value)}
                  className="flex-1 border border-gray-300 rounded p-1 text-sm" />
                <input type="number" value={r.valore}
                  onChange={e => aggiornaRettifica('attivo', i, 'valore', e.target.value)}
                  className="w-28 border border-gray-300 rounded p-1 text-sm text-right" />
                <button onClick={() => rimuoviRettifica('attivo', i)} className="text-red-500 font-bold text-xl">x</button>
              </div>
            ))}
            <button onClick={() => aggiungiRettifica('attivo')} className="text-xs text-midBlue hover:underline">+ Aggiungi rettifica attivo</button>
          </div>
          <div>
            <h5 className="font-semibold text-sm text-gray-700 mb-1">Rettifiche Passivo</h5>
            <p className="text-[10px] text-gray-500 mb-2">Inserire in positivo. Verranno sottratte dal PN.</p>
            {(data.rettifichePassivo || []).map((r, i) => (
              <div key={i} className="flex space-x-2 mb-2 items-center">
                <input type="text" placeholder="Es. Fondo rischi non stanziato" value={r.nome}
                  onChange={e => aggiornaRettifica('passivo', i, 'nome', e.target.value)}
                  className="flex-1 border border-gray-300 rounded p-1 text-sm" />
                <input type="number" value={r.valore}
                  onChange={e => aggiornaRettifica('passivo', i, 'valore', e.target.value)}
                  className="w-28 border border-gray-300 rounded p-1 text-sm text-right" />
                <button onClick={() => rimuoviRettifica('passivo', i)} className="text-red-500 font-bold text-xl">x</button>
              </div>
            ))}
            <button onClick={() => aggiungiRettifica('passivo')} className="text-xs text-midBlue hover:underline">+ Aggiungi rettifica passivo</button>
          </div>
        </div>
      </div>

      {/* Beni Intangibili — Metodo Patrimoniale Complesso (P1.7) */}
      <div className="mt-6 bg-gradient-to-r from-indigo-50 to-blue-50 p-4 rounded-lg border border-indigo-200">
        <h4 className="font-bold text-darkBlue mb-1">Beni Intangibili (Metodo Patrimoniale Complesso)</h4>
        <p className="text-xs text-gray-500 mb-4">Se presenti, l'app utilizza automaticamente il Metodo Patrimoniale Complesso (K' + intangibili + surplus asset), che include la valorizzazione di asset immateriali non iscritti in bilancio.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h5 className="font-semibold text-sm text-gray-700 mb-2">Asset Intangibili Non Contabilizzati</h5>
            {(data.intangibili || []).map((r, i) => (
              <div key={i} className="flex space-x-2 mb-2 items-center">
                <input type="text" placeholder="Es. Brand, Portafoglio clienti" value={r.nome}
                  onChange={e => { const arr=[...(data.intangibili||[])]; arr[i]={...arr[i],nome:e.target.value}; onChange('bilancio',{...data,intangibili:arr}); }}
                  className="flex-1 border border-gray-300 rounded p-1 text-sm" />
                <input type="number" value={r.valore}
                  onChange={e => { const arr=[...(data.intangibili||[])]; arr[i]={...arr[i],valore:Number(e.target.value)}; onChange('bilancio',{...data,intangibili:arr}); }}
                  className="w-28 border border-gray-300 rounded p-1 text-sm text-right" />
                <button onClick={() => { const arr=(data.intangibili||[]).filter((_,j)=>j!==i); onChange('bilancio',{...data,intangibili:arr}); }}
                  className="text-red-500 font-bold text-xl">x</button>
              </div>
            ))}
            <button onClick={() => onChange('bilancio',{...data,intangibili:[...(data.intangibili||[]),{nome:'',valore:0}]})}
              className="text-xs text-indigo-600 hover:underline">+ Aggiungi asset intangibile</button>
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Surplus Asset (Asset non operativi da liquidare)</label>
            <p className="text-xs text-gray-500 mb-2">Immobili non strumentali, partecipazioni non consolidate, eccesso di liquidita.</p>
            <input type="number" value={data.surplusAsset || 0}
              onChange={e => onChange('bilancio', {...data, surplusAsset: Number(e.target.value)})}
              className="w-full border border-gray-300 rounded p-1.5" />
          </div>
        </div>
      </div>
    </div>
  );
}

function TabParametri({ data, onChange, settoreAzienda }) {
  const handleChange = (e) => {
    onChange('parametri', { ...data, [e.target.name]: Number(e.target.value) });
  };

  const db = window.DamodaranData;
  const [settoreScelto, setSettoreScelto] = window.React.useState('');
  const [benchmarkApplicato, setBenchmarkApplicato] = window.React.useState(false);

  // Auto-suggerisce un settore se il testo in Tab A corrisponde
  window.React.useEffect(() => {
    if (!db || !settoreAzienda) return;
    const text = settoreAzienda.toLowerCase();
    const match = db.settori.find(s =>
      s.nome.toLowerCase().split(/[\s,&]/g).some(w => w.length > 4 && text.includes(w))
    );
    if (match) setSettoreScelto(match.id);
  }, [settoreAzienda]);

  const applicaBenchmark = () => {
    if (!db || !settoreScelto) return;
    const s = db.settori.find(x => x.id === settoreScelto);
    if (!s) return;
    const nuoviParametri = {
      ...data,
      beta: s.beta,
      premioRischio: s.erp,
      evEbitda: s.evEbitda || 0,
      evEbit: s.evEbit || 0,
      evRicavi: s.evRicavi || 0,
      pE: s.pE || 0,
      pBv: s.pBv || 0,
    };
    onChange('parametri', nuoviParametri);
    setBenchmarkApplicato(true);
    setTimeout(() => setBenchmarkApplicato(false), 4000);
  };

  const settoreCorrente = db ? db.settori.find(x => x.id === settoreScelto) : null;

  // Validazioni di range professionali
  const RANGES = {
    r0:           { min: 0,   max: 10,  label: 'Risk-free (r0)' },
    premioRischio:{ min: 1,   max: 12,  label: 'Premio Rischio' },
    beta:         { min: 0.1, max: 5,   label: 'Beta' },
    kd:           { min: 0,   max: 25,  label: 'Costo del Debito' },
    t:            { min: 0,   max: 50,  label: 'Aliquota Fiscale' },
    rapportoDebito:{ min: 0, max: 100,  label: 'Rapporto D/(D+E)' },
    g:            { min: -5,  max: 7,   label: 'g (crescita terminale)' },
    n:            { min: 1,   max: 15,  label: 'Orizzonte n anni' },
    dlom:         { min: 0,   max: 50,  label: 'DLOM' },
  };

  const getWarning = (name) => {
    const r = RANGES[name];
    if (!r) return null;
    const v = data[name];
    if (v === undefined || v === null || v === '') return null;
    if (v < r.min || v > r.max) {
      return `${r.label}: valore fuori range professionale [${r.min}% – ${r.max}%]`;
    }
    return null;
  };

  const InputConValidazione = ({ name, step, label, note }) => {
    const warn = getWarning(name);
    return (
      <div>
        <label className="block text-xs font-medium text-gray-600">{label}</label>
        {note && <p className="text-xs text-gray-400 mb-1">{note}</p>}
        <input
          type="number" step={step || 'any'} name={name}
          value={data[name] !== undefined ? data[name] : ''}
          onChange={handleChange}
          className={`w-full border rounded p-1 mt-1 ${warn ? 'border-orange-400 bg-orange-50' : 'border-gray-300'}`}
        />
        {warn && <p className="text-xs text-orange-600 mt-1">⚠ {warn}</p>}
      </div>
    );
  };

  return (
    <div className="space-y-4 animate-in fade-in">
      <h3 className="text-xl font-bold text-midBlue border-b pb-2">Parametri Extra-Contabili</h3>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-4 rounded border border-grayBorder">
          <h4 className="font-semibold text-darkBlue mb-3">Tassi (CAPM)</h4>
          <div className="space-y-2">
            <div>
              <label className="block text-xs font-medium text-gray-600">Risk-free (r0) %</label>
              <input type="number" step="0.1" name="r0" value={data.r0} onChange={handleChange} className="w-full border border-gray-300 rounded p-1 mt-1" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600">Premio Rischio Mercato (rm-r0) %</label>
              <input type="number" step="0.1" name="premioRischio" value={data.premioRischio} onChange={handleChange} className="w-full border border-gray-300 rounded p-1 mt-1" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600">Beta Settoriale</label>
              <input type="number" step="0.01" name="beta" value={data.beta} onChange={handleChange} className="w-full border border-gray-300 rounded p-1 mt-1" />
            </div>
          </div>
        </div>
        
        <div className="bg-white p-4 rounded border border-grayBorder">
          <h4 className="font-semibold text-darkBlue mb-3">Struttura & Fiscalità</h4>
          <div className="space-y-2">
            <div>
              <label className="block text-xs font-medium text-gray-600">Costo del Debito (Kd) %</label>
              <input type="number" step="0.1" name="kd" value={data.kd} onChange={handleChange} className="w-full border border-gray-300 rounded p-1 mt-1" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600">Aliquota Fiscale (T) %</label>
              <input type="number" step="0.1" name="t" value={data.t} onChange={handleChange} className="w-full border border-gray-300 rounded p-1 mt-1" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600">Rapporto D/(D+E) %</label>
              <input type="number" step="1" name="rapportoDebito" value={data.rapportoDebito} onChange={handleChange} className="w-full border border-gray-300 rounded p-1 mt-1" />
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded border border-grayBorder">
          <h4 className="font-semibold text-darkBlue mb-3">Previsioni & Tassi di Attualizzazione</h4>
          <div className="space-y-2">
            <div>
              <label className="block text-xs font-medium text-gray-600">Tasso di crescita terminale (g) %</label>
              <input type="number" step="0.1" name="g" value={data.g} onChange={handleChange} className="w-full border border-gray-300 rounded p-1 mt-1" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600">Orizzonte Esplicito (n anni)</label>
              <input type="number" name="n" value={data.n} onChange={handleChange} className="w-full border border-gray-300 rounded p-1 mt-1" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600">Sconto Illiquidità (DLOM) %</label>
              <input type="number" name="dlom" value={data.dlom} onChange={handleChange} className="w-full border border-gray-300 rounded p-1 mt-1" />
            </div>
            <div className="pt-2 border-t border-gray-100 mt-2">
              <label className="block text-xs font-medium text-gray-600">Tasso i' Metodo Misto (%)</label>
              <p className="text-xs text-gray-400 mb-1">Tasso di attualizzazione dei sovraredditi (OIV). Lascia 0 per auto (WACC+2%).</p>
              <input type="number" step="0.1" name="iPrimo" value={data.iPrimo || 0} onChange={handleChange} className="w-full border border-gray-300 rounded p-1 mt-1" />
            </div>
          </div>
        </div>
      </div>

      {/* ===== PANNELLO BENCHMARK DAMODARAN ===== */}
      {db && (
        <div className="mt-4 bg-gradient-to-br from-blue-50 to-indigo-50 p-4 rounded-xl border-2 border-indigo-200 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h4 className="font-bold text-indigo-800 flex items-center space-x-2">
                <span>📊</span>
                <span>Benchmark Settoriali Damodaran</span>
              </h4>
              <p className="text-xs text-indigo-500 mt-0.5">{db.vintage} — Mercato Europeo</p>
            </div>
            {benchmarkApplicato && (
              <span className="text-xs bg-green-100 text-green-700 font-semibold px-3 py-1 rounded-full">
                ✓ Benchmark applicato!
              </span>
            )}
          </div>

          <div className="flex space-x-3 items-end">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-indigo-700 mb-1">Seleziona settore merceologico</label>
              <select
                value={settoreScelto}
                onChange={e => { setSettoreScelto(e.target.value); setBenchmarkApplicato(false); }}
                className="w-full border-2 border-indigo-300 rounded-lg p-2 text-sm bg-white focus:ring-2 focus:ring-indigo-400 outline-none"
              >
                <option value="">-- Scegli il settore --</option>
                {db.settori.map(s => (
                  <option key={s.id} value={s.id}>{s.nome}</option>
                ))}
              </select>
            </div>
            <button
              onClick={applicaBenchmark}
              disabled={!settoreScelto}
              className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition text-sm whitespace-nowrap"
            >
              Applica ai Parametri
            </button>
          </div>

          {settoreCorrente && (
            <div className="mt-4 bg-white rounded-lg p-3 border border-indigo-100">
              <div className="flex justify-between items-start mb-2">
                <h5 className="font-semibold text-sm text-indigo-800">{settoreCorrente.nome}</h5>
                <span className="text-xs text-gray-400">ATECO: {settoreCorrente.ateco}</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">
                <div className="bg-indigo-50 rounded p-2 text-center">
                  <p className="text-xs text-gray-500">Beta</p>
                  <p className="font-bold text-indigo-700">{settoreCorrente.beta}</p>
                </div>
                <div className="bg-indigo-50 rounded p-2 text-center">
                  <p className="text-xs text-gray-500">ERP</p>
                  <p className="font-bold text-indigo-700">{settoreCorrente.erp}%</p>
                </div>
                <div className="bg-indigo-50 rounded p-2 text-center">
                  <p className="text-xs text-gray-500">EV/EBITDA</p>
                  <p className="font-bold text-indigo-700">{settoreCorrente.evEbitda !== null ? settoreCorrente.evEbitda + 'x' : 'N/A'}</p>
                </div>
                <div className="bg-indigo-50 rounded p-2 text-center">
                  <p className="text-xs text-gray-500">P/E</p>
                  <p className="font-bold text-indigo-700">{settoreCorrente.pE !== null ? settoreCorrente.pE + 'x' : 'N/A'}</p>
                </div>
                <div className="bg-indigo-50 rounded p-2 text-center">
                  <p className="text-xs text-gray-500">EV/EBIT</p>
                  <p className="font-bold text-indigo-700">{settoreCorrente.evEbit !== null ? settoreCorrente.evEbit + 'x' : 'N/A'}</p>
                </div>
                <div className="bg-indigo-50 rounded p-2 text-center">
                  <p className="text-xs text-gray-500">EV/Ricavi</p>
                  <p className="font-bold text-indigo-700">{settoreCorrente.evRicavi !== null ? settoreCorrente.evRicavi + 'x' : 'N/A'}</p>
                </div>
                <div className="bg-indigo-50 rounded p-2 text-center">
                  <p className="text-xs text-gray-500">P/BV</p>
                  <p className="font-bold text-indigo-700">{settoreCorrente.pBv !== null ? settoreCorrente.pBv + 'x' : 'N/A'}</p>
                </div>
              </div>
              {settoreCorrente.note && (
                <p className="text-xs text-gray-600 bg-yellow-50 border border-yellow-100 rounded p-2">
                  📌 {settoreCorrente.note}
                </p>
              )}
              <p className="text-xs text-gray-400 mt-2">
                Fonte: <a href="https://pages.stern.nyu.edu/~adamodar/" target="_blank" className="underline">Damodaran Online</a> — {db.vintage}.
                Clicca "Applica ai Parametri" per pre-compilare Beta, Premio Rischio e tutti i Multipli di Mercato.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Multipli di Mercato */}
      <div className="bg-white p-4 rounded border border-grayBorder mt-4">
        <h4 className="font-semibold text-darkBlue mb-3">Multipli di Mercato Comparabili (per Metodo Multipli)</h4>
        <p className="text-xs text-gray-500 mb-3">Inserisci i multipli medi delle aziende comparabili del settore.</p>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-600">EV/EBITDA</label>
            <input type="number" step="0.1" name="evEbitda" value={data.evEbitda || 0} onChange={handleChange} className="w-full border border-gray-300 rounded p-1 mt-1" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600">EV/EBIT</label>
            <input type="number" step="0.1" name="evEbit" value={data.evEbit || 0} onChange={handleChange} className="w-full border border-gray-300 rounded p-1 mt-1" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600">EV/Ricavi</label>
            <input type="number" step="0.1" name="evRicavi" value={data.evRicavi || 0} onChange={handleChange} className="w-full border border-gray-300 rounded p-1 mt-1" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600">P/E</label>
            <input type="number" step="0.1" name="pE" value={data.pE || 0} onChange={handleChange} className="w-full border border-gray-300 rounded p-1 mt-1" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600">P/BV</label>
            <input type="number" step="0.1" name="pBv" value={data.pBv || 0} onChange={handleChange} className="w-full border border-gray-300 rounded p-1 mt-1" />
          </div>
        </div>
      </div>
    </div>
  );
}

function TabContoEconomico({ data, onChange }) {
  const handleChange = (e) => {
    onChange('contoEconomico', { ...data, [e.target.name]: Number(e.target.value) });
  };

  return (
    <div className="space-y-4 animate-in fade-in">
      <h3 className="text-xl font-bold text-midBlue border-b pb-2">Conto Economico</h3>
      <p className="text-sm text-gray-600">Inserisci i valori del Conto Economico (in EUR). Il Reddito Normalizzato è utilizzato dai metodi Reddituale e Misto.</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4 bg-white p-4 rounded-lg shadow-sm border border-grayBorder">
          <h4 className="font-bold text-darkBlue">Conto Economico (CE)</h4>
          <div>
            <label className="block text-sm font-medium text-gray-700">Ricavi Totali</label>
            <input type="number" name="ricavi" value={data.ricavi || 0} onChange={handleChange} className="w-full border border-gray-300 rounded p-1.5 mt-1" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">EBITDA</label>
            <input type="number" name="ebitda" value={data.ebitda || 0} onChange={handleChange} className="w-full border border-gray-300 rounded p-1.5 mt-1" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">EBIT (Risultato Operativo)</label>
            <input type="number" name="ebit" value={data.ebit || 0} onChange={handleChange} className="w-full border border-gray-300 rounded p-1.5 mt-1" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Utile Netto</label>
            <input type="number" name="utileNetto" value={data.utileNetto || 0} onChange={handleChange} className="w-full border border-gray-300 rounded p-1.5 mt-1" />
          </div>
        </div>
        <div className="space-y-4 bg-white p-4 rounded-lg shadow-sm border border-grayBorder">
          <h4 className="font-bold text-darkBlue">Dati Normalizzati</h4>
          <div>
            <label className="block text-sm font-medium text-gray-700">Reddito Medio Normalizzato</label>
            <p className="text-xs text-gray-500 mt-1 mb-2">Usato per i metodi Reddituale e Misto. È l'utile netto rettificato da componenti straordinarie, in media sugli ultimi 3-5 anni.</p>
            <input type="number" name="redditoNormalizzato" value={data.redditoNormalizzato || 0} onChange={handleChange} className="w-full border border-gray-300 rounded p-1.5 mt-1" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Capitale Investito Netto (CIN)</label>
            <p className="text-xs text-gray-500 mt-1 mb-2">Usato per il metodo EVA. Di solito: Patrimonio Netto + Debiti Finanziari.</p>
            <input type="number" name="cin" value={data.cin || 0} onChange={handleChange} className="w-full border border-gray-300 rounded p-1.5 mt-1" />
          </div>
        </div>
      </div>
    </div>
  );
}

function TabPrevisionali({ data, onChange, nAnni }) {
  const n = Math.max(1, Math.min(10, nAnni || 3));

  const handleFlussoChange = (anno, campo, valore) => {
    const flussiAggiornati = [...(data.flussi || [])];
    while (flussiAggiornati.length < n) {
      flussiAggiornati.push({ nopat: 0, ammortamenti: 0, deltaCcn: 0, capex: 0 });
    }
    flussiAggiornati[anno] = { ...flussiAggiornati[anno], [campo]: Number(valore) };
    onChange('previsionali', { ...data, flussi: flussiAggiornati });
  };

  const flussi = data.flussi || Array(n).fill({ nopat: 0, ammortamenti: 0, deltaCcn: 0, capex: 0 });

  return (
    <div className="space-y-4 animate-in fade-in">
      <h3 className="text-xl font-bold text-midBlue border-b pb-2">Flussi Previsionali (DCF / EVA)</h3>
      <p className="text-sm text-gray-600">Inserisci i flussi di cassa previsionali per i {n} anni dell'orizzonte esplicito (impostato in Tab C).</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-darkBlue text-white">
              <th className="p-2 text-left">Anno</th>
              <th className="p-2 text-right">NOPAT (€)</th>
              <th className="p-2 text-right">Ammortamenti (€)</th>
              <th className="p-2 text-right">Δ CCN (€)</th>
              <th className="p-2 text-right">Capex (€)</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: n }, (_, i) => (
              <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                <td className="p-2 font-semibold text-darkBlue">Anno {i + 1}</td>
                {['nopat', 'ammortamenti', 'deltaCcn', 'capex'].map(campo => (
                  <td key={campo} className="p-1">
                    <input
                      type="number"
                      value={(flussi[i] && flussi[i][campo]) || 0}
                      onChange={e => handleFlussoChange(i, campo, e.target.value)}
                      className="w-full border border-gray-300 rounded p-1 text-right"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="bg-lightBlue/20 p-4 rounded border border-lightBlue text-xs text-gray-700 mt-2">
        <strong>Nota:</strong> NOPAT = Reddito Operativo × (1 - t). ΔCCN positivo = assorbimento di cassa. Capex = investimenti in immobilizzazioni.
      </div>
    </div>
  );
}

function InputData({ setCurrentPage }) {
  const [activeTab, setActiveTab] = useState('azienda');
  const [autoSaveStatus, setAutoSaveStatus] = useState('idle'); // idle | saving | saved
  const autoSaveTimerRef = window.React.useRef(null);

  // Stato Globale dell'Input
  const [formData, setFormData] = useState({
    azienda: { ragioneSociale: '', settore: '', dataRiferimento: '', descrizione: '' },
    bilancio: { immateriali: 0, materiali: 0, rimanenze: 0, crediti: 0, liquide: 0, pnContabile: 0, tfr: 0, debitiFinanziari: 0, debitiCommerciali: 0 },
    parametri: { r0: 3.5, premioRischio: 5.5, beta: 1.10, kd: 4.5, t: 27.9, rapportoDebito: 40, g: 2.0, n: 3, dlom: 20, evEbitda: 0, evEbit: 0, evRicavi: 0, pE: 0, pBv: 0 },
    contoEconomico: { ricavi: 0, ebitda: 0, ebit: 0, utileNetto: 0, redditoNormalizzato: 0, cin: 0 },
    previsionali: { flussi: [] }
  });

  // Carica i dati dal Progetto Attivo all'avvio
  useEffect(() => {
    const project = window.ValutazioneDB.getActiveProject();
    if (project && project.data) {
      setFormData(project.data);
    }
  }, []);

  const handleDataChange = (section, data) => {
    setFormData(prev => {
      const nuovoFormData = { ...prev, [section]: data };
      // Autosalvataggio debounced: resetta il timer ad ogni modifica
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = setTimeout(() => {
        window.ValutazioneDB.saveActiveProjectData('data', nuovoFormData);
        setAutoSaveStatus('saved');
        setTimeout(() => setAutoSaveStatus('idle'), 3000);
      }, 30000); // 30 secondi
      setAutoSaveStatus('idle');
      return nuovoFormData;
    });
  };

  const handleSave = () => {
    window.ValutazioneDB.saveActiveProjectData('data', formData);
    alert('Dati salvati con successo nel progetto!');
    setCurrentPage('methods');
  };

  const handleSnapshot = () => {
    const label = prompt('Nome dello snapshot (lascia vuoto per usare la data):', new Date().toLocaleString('it-IT'));
    if (label !== null) {
      window.ValutazioneDB.saveActiveProjectData('data', formData);
      window.ValutazioneDB.saveSnapshot(label || undefined);
      alert('Snapshot creato con successo!');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end border-b-2 border-midBlue pb-4">
        <div>
          <h2 className="text-3xl font-bold text-darkBlue">Inserimento Dati</h2>
          <p className="text-gray-600 mt-1">Compila le sezioni per fornire all'applicativo le basi di calcolo.</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-grayBorder overflow-hidden">
        <div className="flex border-b border-grayBorder bg-grayBg">
          <button 
            onClick={() => setActiveTab('azienda')}
            className={`flex-1 py-4 font-semibold text-sm transition-colors ${activeTab === 'azienda' ? 'bg-white text-accent border-b-2 border-accent' : 'text-gray-500 hover:bg-gray-100'}`}
          >
            Tab A - Dati Aziendali
          </button>
          <button 
            onClick={() => setActiveTab('bilancio')}
            className={`flex-1 py-4 font-semibold text-sm transition-colors ${activeTab === 'bilancio' ? 'bg-white text-accent border-b-2 border-accent' : 'text-gray-500 hover:bg-gray-100'}`}
          >
            Tab B - Stato Patrimoniale
          </button>
          <button 
            onClick={() => setActiveTab('parametri')}
            className={`flex-1 py-4 font-semibold text-sm transition-colors ${activeTab === 'parametri' ? 'bg-white text-accent border-b-2 border-accent' : 'text-gray-500 hover:bg-gray-100'}`}
          >
            Tab C - Parametri & Multipli
          </button>
          <button 
            onClick={() => setActiveTab('contoEconomico')}
            className={`flex-1 py-4 font-semibold text-sm transition-colors ${activeTab === 'contoEconomico' ? 'bg-white text-accent border-b-2 border-accent' : 'text-gray-500 hover:bg-gray-100'}`}
          >
            Tab D - Conto Economico
          </button>
          <button 
            onClick={() => setActiveTab('previsionali')}
            className={`flex-1 py-4 font-semibold text-sm transition-colors ${activeTab === 'previsionali' ? 'bg-white text-accent border-b-2 border-accent' : 'text-gray-500 hover:bg-gray-100'}`}
          >
            Tab E - Flussi Previsionali
          </button>
        </div>

        <div className="p-8">
          {activeTab === 'azienda' && <TabDatiAziendali data={formData.azienda} onChange={handleDataChange} />}
          {activeTab === 'bilancio' && <TabStatoPatrimoniale data={formData.bilancio} onChange={handleDataChange} />}
          {activeTab === 'parametri' && <TabParametri data={formData.parametri} onChange={handleDataChange} settoreAzienda={formData.azienda.settore} />}
          {activeTab === 'contoEconomico' && <TabContoEconomico data={formData.contoEconomico || {}} onChange={handleDataChange} />}
          {activeTab === 'previsionali' && <TabPrevisionali data={formData.previsionali || {}} onChange={handleDataChange} nAnni={formData.parametri.n} />}
        </div>

        <div className="bg-grayBg p-4 border-t border-grayBorder flex justify-between items-center">
          <div className="text-xs text-gray-400 flex items-center space-x-1">
            {autoSaveStatus === 'saved' && <><span className="w-2 h-2 bg-green-400 rounded-full inline-block"></span><span className="text-green-600 font-medium">Autosalvataggio completato</span></>}
            {autoSaveStatus === 'idle' && <span>I dati vengono autosalvati ogni 30 secondi</span>}
          </div>
          <div className="flex">
          <button onClick={handleSnapshot} className="px-4 py-2 border border-gray-400 text-gray-600 font-semibold rounded hover:bg-gray-100 transition flex items-center mr-2">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 mr-1"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            Crea Snapshot
          </button>
          <button onClick={handleSave} className="px-6 py-2 bg-midBlue text-white font-semibold rounded hover:bg-darkBlue transition flex items-center">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 mr-2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
            Salva e Procedi
          </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function App() {
  const [currentPage, setCurrentPage] = useState('dashboard');

  useEffect(() => {
    if (window.lucide) {
      window.lucide.createIcons();
    }
  });

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard': return <Dashboard setCurrentPage={setCurrentPage} />;
      case 'input': return <InputData setCurrentPage={setCurrentPage} />;
      case 'methods': return window.MethodsSelection ? <window.MethodsSelection setCurrentPage={setCurrentPage} /> : <div>Caricamento selezione metodi...</div>;
      case 'results': return window.Results ? <window.Results /> : <div>Caricamento risultati...</div>;
      case 'export': return window.AIAssistant ? <window.AIAssistant /> : <div>Caricamento modulo AI...</div>;
      default: return (
        <div className="flex flex-col items-center justify-center h-64 text-gray-500">
          <i data-lucide="construction" className="w-16 h-16 mb-4 text-accent"></i>
          <h2 className="text-2xl font-bold">In costruzione</h2>
          <p>Questo modulo fa parte del prossimo Sprint.</p>
        </div>
      );
    }
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar currentPage={currentPage} setCurrentPage={setCurrentPage} />
      
      <main className="flex-1 ml-64 bg-grayBg min-h-screen">
        <header className="bg-white border-b border-grayBorder h-16 flex items-center justify-between px-8">
          <div className="text-sm font-medium text-gray-500 flex items-center space-x-2">
            <span>ValutazioneApp</span>
            <span>/</span>
            <span className="text-midBlue">{currentPage.charAt(0).toUpperCase() + currentPage.slice(1)}</span>
          </div>
          <div className="flex items-center space-x-4">
            <span className="w-8 h-8 rounded-full bg-lightBlue flex items-center justify-center text-darkBlue font-bold">
              U
            </span>
          </div>
        </header>

        <div className="p-8">
          {renderPage()}
        </div>
      </main>
    </div>
  );
}

const rootElement = document.getElementById('root');
const root = ReactDOM.createRoot(rootElement);
root.render(<App />);
