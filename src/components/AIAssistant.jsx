const { useState, useEffect } = window.React;

window.AIAssistant = function AIAssistant() {
  const [apiKey, setApiKey] = useState('');
  const [aiProvider, setAiProvider] = useState('anthropic');
  const [status, setStatus] = useState('idle'); // idle, loading, success, error
  const [reportTesto, setReportTesto] = useState('');
  const [erroreMsg, setErroreMsg] = useState('');

  const [inputData, setInputData] = useState(null);
  const [selMetodi, setSelMetodi] = useState(null);
  const [risultatiCalcolati, setRisultatiCalcolati] = useState({});

  useEffect(() => {
    // Carica API key se salvata
    const savedKey = localStorage.getItem('anthropic_api_key');
    if (savedKey) setApiKey(savedKey);

    const savedProvider = localStorage.getItem('ai_provider');
    if (savedProvider) setAiProvider(savedProvider);

    // Carica dati dal progetto corrente
    const project = window.ValutazioneDB.getActiveProject();
    if (project && project.data && project.metodi) {
      setInputData(project.data);
      setSelMetodi(project.metodi);
      calcolaTutto(project.data, project.metodi);
    }
  }, []);

  const calcolaTutto = (data, metodiScelti) => {
    const res = {};
    const engine = window.ValutazioneMethods;
    if (!engine) return;

    const metodiDaCalcolare = [metodiScelti.principale, ...metodiScelti.controllo];
    
    const ce = data.contoEconomico || {};
    const prev = data.previsionali || {};
    const par = data.parametri;
    const bil = data.bilancio;

    const rettificheAttivo = bil.rettificheAttivo || [];
    const rettifichePassivo = bil.rettifichePassivo || [];
    const kPrimo = engine.patrimoniale.calcolaSemplice(bil.pnContabile, rettificheAttivo, rettifichePassivo).kPrimo;
    const ke = engine.wacc.calcolaKe(par.r0 / 100, par.premioRischio / 100, par.beta);
    const wacc = engine.wacc.calcolaWACC(par.kd / 100, par.t / 100, par.rapportoDebito / 100, ke);
    const redditoNorm = ce.redditoNormalizzato || 0;
    const cin = ce.cin || (bil.pnContabile + bil.debitiFinanziari);
    const flussiReali = (prev.flussi && prev.flussi.length > 0)
      ? prev.flussi
      : Array(par.n || 3).fill({ nopat: 0, ammortamenti: 0, deltaCcn: 0, capex: 0 });
    const pfn = bil.debitiFinanziari || 0;

    metodiDaCalcolare.forEach(m => {
      switch(m) {
        case 'patrimoniale': {
          const rA = bil.rettificheAttivo || [];
          const rP = bil.rettifichePassivo || [];
          const semplice = engine.patrimoniale.calcolaSemplice(bil.pnContabile, rA, rP);
          const intangibili = bil.intangibili || [];
          const surplusAsset = bil.surplusAsset || 0;
          if (intangibili.length > 0 || surplusAsset > 0) {
            res.patrimoniale = engine.patrimoniale.calcolaComplesso(semplice.kPrimo, intangibili, surplusAsset).w;
          } else {
            res.patrimoniale = semplice.kPrimo;
          }
          break;
        }
        case 'reddituale': {
          const variante = metodiScelti.redditualeVariante || 'crescita';
          if (variante === 'illimitata') res.reddituale = engine.reddituale.calcolaIllimitata(redditoNorm, ke);
          else if (variante === 'limitata') res.reddituale = engine.reddituale.calcolaLimitata(redditoNorm, ke, par.n);
          else res.reddituale = (par.g/100 < ke) ? engine.reddituale.calcolaCrescita(redditoNorm, ke, par.g/100) : 0;
          break;
        }
        case 'misto': {
          const iPrimo = (par.iPrimo && par.iPrimo > 0) ? par.iPrimo/100 : wacc + 0.02;
          res.misto = engine.misto.calcolaMisto(kPrimo, redditoNorm, wacc, iPrimo, par.n).w;
          break;
        }
        case 'eva': {
          const nopats = flussiReali.map(f => f.nopat || 0);
          res.eva = engine.eva.calcolaEVA(nopats, cin, wacc, par.g / 100, pfn).equityValue;
          break;
        }
        case 'dcf': {
          const g = par.g / 100;
          res.dcf = (g < wacc) ? engine.dcf.calcolaDCF(flussiReali, wacc, g, pfn).equityValue : 0;
          break;
        }
        case 'multipli': {
          const mRes = engine.multipli.calcolaMultipli(
            { ebitda: ce.ebitda || 0, ebit: ce.ebit || 0, ricavi: ce.ricavi || 0, utile: ce.utileNetto || 0, pn: bil.pnContabile, pfn },
            { evEbitda: par.evEbitda || 0, evEbit: par.evEbit || 0, evRicavi: par.evRicavi || 0, pE: par.pE || 0, pBv: par.pBv || 0 },
            par.dlom / 100
          );
          res.multipli = mRes.mediana || mRes.equityMedio;
          break;
        }
        default: break;
      }
    });
    setRisultatiCalcolati(res);
  };

  const handleSaveKey = (e) => {
    setApiKey(e.target.value);
    localStorage.setItem('anthropic_api_key', e.target.value);
  };

  const handleSaveProvider = (e) => {
    setAiProvider(e.target.value);
    localStorage.setItem('ai_provider', e.target.value);
  };

  const generaTestoPrompt = () => {
    if (!inputData || !selMetodi) return "";
    return `
Sei un esperto Dottore Commercialista e Revisore Legale.
Il tuo compito è redigere una Relazione Professionale di Valutazione d'Azienda, completa, formale e molto dettagliata, spiegando TUTTI i passaggi logici e matematici effettuati per arrivare al risultato, senza tralasciare niente.

DATI AZIENDALI:
- Ragione Sociale: ${inputData.azienda.ragioneSociale || "Non definita"}
- Settore: ${inputData.azienda.settore || "Non definito"}
- Data Riferimento: ${inputData.azienda.dataRiferimento || "Non definita"}
- Descrizione: ${inputData.azienda.descrizione || "Nessuna"}

PARAMETRI DI BASE (Tassi e Fiscalità):
- Risk Free Rate (r0): ${inputData.parametri.r0}%
- Premio al Rischio: ${inputData.parametri.premioRischio}%
- Beta: ${inputData.parametri.beta}
- Costo del Debito (Kd): ${inputData.parametri.kd}%
- Aliquota Fiscale (t): ${inputData.parametri.t}%
- Rapporto Debito/Equity: ${inputData.parametri.rapportoDebito}%
- Tasso di Crescita (g): ${inputData.parametri.g}%

VALORI CONTABILI PRINCIPALI:
- Patrimonio Netto: € ${inputData.bilancio.pnContabile}
- Disponibilità Liquide: € ${inputData.bilancio.liquide}
- Debiti Finanziari: € ${inputData.bilancio.debitiFinanziari}

METODO PRINCIPALE SCELTO: ${selMetodi.principale.toUpperCase()}
- Valore Calcolato (Equity Value): € ${Math.round(risultatiCalcolati[selMetodi.principale] || 0)}

METODI DI CONTROLLO:
${selMetodi.controllo.map(m => `- ${m.toUpperCase()}: € ${Math.round(risultatiCalcolati[m] || 0)}`).join('\n')}

ISTRUZIONI PER LA RELAZIONE:
1. Inizia con un'introduzione formale e i dati dell'azienda.
2. Dettaglia le assunzioni sui parametri macroeconomici (WACC, CAPM, ecc.).
3. Per il metodo principale (${selMetodi.principale.toUpperCase()}), spiega punto per punto la formula teorica e come i dati inseriti portano al risultato finale di € ${Math.round(risultatiCalcolati[selMetodi.principale] || 0)}. Non omettere i passaggi!
4. Analizza i risultati dei metodi di controllo confrontandoli con il principale.
5. Concludi con la sintesi del Valore del Capitale Economico e uno spazio per la firma del professionista.

Utilizza il formato Markdown per la formattazione (titoli, elenchi puntati, grassetto).`;
  };

  const copiaPromptManuale = () => {
    const prompt = generaTestoPrompt();
    if (!prompt) {
      alert("Nessun dato di valutazione trovato. Compila prima i form di Inserimento Dati.");
      return;
    }
    navigator.clipboard.writeText(prompt);
    alert("Prompt copiato con successo! Ora puoi incollarlo nella chat web di ChatGPT o Claude.");
  };

  const generaRelazione = async () => {
    if (!inputData || !selMetodi) {
      alert("Nessun dato di valutazione trovato. Compila prima i form di Inserimento Dati.");
      return;
    }

    setStatus('loading');
    setErroreMsg('');

    // Costruzione del Prompt
    const prompt = generaTestoPrompt();

    // Mock Mode se non c'è la chiave
    if (!apiKey || apiKey.trim() === '') {
      setTimeout(() => {
        setReportTesto("⚠️ **ATTENZIONE: Nessuna API Key fornita. Questa è una relazione generata in MOCK MODE per puro scopo dimostrativo.** ⚠️\n\n# RELAZIONE DI STIMA DEL CAPITALE ECONOMICO\n\n## 1. PREMESSA E DATI AZIENDALI\nLa presente relazione ha per oggetto la determinazione del capitale economico della società **" + (inputData.azienda.ragioneSociale || 'Azienda Test S.p.A.') + "**. La valutazione è stata condotta assumendo come data di riferimento il " + (inputData.azienda.dataRiferimento || '31/12/2023') + ".\n\n## 2. METODOLOGIA DI VALUTAZIONE E ASSUNZIONI\nSi è proceduto alla determinazione del costo del capitale proprio (Ke) secondo il modello CAPM (Capital Asset Pricing Model), impiegando un Risk Free del " + inputData.parametri.r0 + "% e un premio al rischio del " + inputData.parametri.premioRischio + "%. Con un Beta pari a " + inputData.parametri.beta + ", ne consegue un costo del capitale adeguato al rischio d'impresa.\n\nIl Costo Medio Ponderato del Capitale (WACC) è stato determinato considerando un costo del debito (Kd) del " + inputData.parametri.kd + "% e un'aliquota fiscale teorica del " + inputData.parametri.t + "%.\n\n## 3. APPLICAZIONE DEL METODO PRINCIPALE (" + selMetodi.principale.toUpperCase() + ")\nIl metodo prescelto come principale per la valutazione è quello **" + selMetodi.principale.toUpperCase() + "**.\nCome da teoria aziendalistica, il calcolo ha previsto l'attualizzazione dei flussi in base al tasso precedentemente calcolato. Il risultato di tale algoritmo ci porta a un Equity Value pari a **€ " + Math.round(risultatiCalcolati[selMetodi.principale] || 0) + "**.\n\n## 4. METODI DI CONTROLLO E SINTESI\nA fini di corroborazione del risultato principale, sono state condotte delle simulazioni mediante i seguenti approcci di mercato/reddituali:\n" + selMetodi.controllo.map(m => "- " + m.toUpperCase() + " che esprime un valore di € " + Math.round(risultatiCalcolati[m] || 0)).join('\n') + "\n\nIl range dei valori ottenuti dai metodi di controllo conferma la congruità del metodo principale.\n\n## 5. CONCLUSIONI\nAlla luce delle analisi condotte, dei dati forniti e delle assunzioni metodologiche adottate, si stima che il Capitale Economico (Equity Value) della società ammonti a **€ " + Math.round(risultatiCalcolati[selMetodi.principale] || 0) + "**.\n\n\nLì, [Data]\n\nIl Perito Valutatore\n_______________________");
        setStatus('success');
      }, 1500);
      return;
    }

    try {
      // Chiamata vera alle API
      let response;
      if (aiProvider === 'anthropic') {
        response = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true' // Permette la chiamata dal browser
          },
          body: JSON.stringify({
            model: 'claude-3-haiku-20240307',
            max_tokens: 3000,
            messages: [{ role: 'user', content: prompt }]
          })
        });
      } else {
        response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: [{ role: 'user', content: prompt }]
          })
        });
      }

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error?.message || 'Errore nella chiamata alle API');
      }

      const data = await response.json();
      if (aiProvider === 'anthropic') {
        setReportTesto(data.content[0].text);
      } else {
        setReportTesto(data.choices[0].message.content);
      }
      setStatus('success');

    } catch (error) {
      console.error(error);
      setErroreMsg(error.message);
      setStatus('error');
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in">
      <div className="flex justify-between items-end border-b-2 border-midBlue pb-4">
        <div>
          <h2 className="text-3xl font-bold text-darkBlue">Relazione & Export AI</h2>
          <p className="text-gray-600 mt-1">Genera il documento formale descrittivo utilizzando Anthropic Claude.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Sidebar Impostazioni */}
        <div className="md:col-span-1 space-y-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-grayBorder">
            <h3 className="text-lg font-bold text-midBlue mb-4 flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 mr-2"><path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/></svg> Impostazioni API
            </h3>
            <p className="text-xs text-gray-500 mb-4">
              Inserisci la tua chiave API per generare la relazione. Se lasci il campo vuoto, verrà utilizzata una modalità dimostrativa (Mock). I dati sono salvati solo sul tuo browser.
            </p>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Provider AI</label>
            <select
              value={aiProvider}
              onChange={handleSaveProvider}
              className="w-full border border-gray-300 rounded p-2 text-sm focus:ring-2 focus:ring-midBlue outline-none mb-3 bg-white"
            >
              <option value="anthropic">Anthropic (Claude)</option>
              <option value="openai">OpenAI (ChatGPT)</option>
            </select>
            <label className="block text-xs font-semibold text-gray-700 mb-1">API Key</label>
            <input 
              type="password" 
              value={apiKey} 
              onChange={handleSaveKey} 
              placeholder={aiProvider === 'anthropic' ? "sk-ant-api03-..." : "sk-proj-..."} 
              className="w-full border border-gray-300 rounded p-2 text-sm focus:ring-2 focus:ring-midBlue outline-none"
            />
            <button 
              onClick={generaRelazione}
              disabled={status === 'loading'}
              className={`w-full mt-4 flex items-center justify-center space-x-2 px-4 py-3 rounded font-bold text-white transition ${status === 'loading' ? 'bg-gray-400 cursor-not-allowed' : 'bg-accent hover:bg-orange-600 shadow'}`}
            >
              {status === 'loading' ? (
                <span>Generazione in corso...</span>
              ) : (
                <div className="flex items-center space-x-2">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>
                  <span>Genera Relazione</span>
                </div>
              )}
            </button>
          </div>

          {/* Card Prompt Manuale */}
          <div className="bg-lightBlue/20 p-5 rounded-xl border border-midBlue/30 shadow-sm mt-4">
            <h3 className="text-md font-bold text-darkBlue mb-2 flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 mr-2"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg> Alternativa Gratuita (Manuale)
            </h3>
            <p className="text-xs text-gray-700 mb-4">
              Non vuoi usare le API a pagamento? Copia il "Megaprompt" contenente i tuoi dati calcolati e incollalo manualmente su ChatGPT, Claude o Gemini!
            </p>
            <button 
              onClick={copiaPromptManuale}
              className="w-full flex items-center justify-center space-x-2 px-3 py-2 bg-white border-2 border-midBlue text-midBlue font-bold rounded hover:bg-midBlue hover:text-white transition"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
              <span>Copia Prompt Manuale</span>
            </button>
          </div>
        </div>

        {/* Area Testo Generato */}
        <div className="md:col-span-2">
          <div className="bg-white rounded-xl shadow-sm border border-grayBorder h-full flex flex-col min-h-[500px]">
            <div className="p-4 border-b border-grayBorder bg-grayBg flex justify-between items-center">
              <h3 className="font-bold text-gray-700">Testo della Relazione</h3>
              {status === 'success' && (
                <button 
                  onClick={() => { navigator.clipboard.writeText(reportTesto); alert('Testo copiato negli appunti!'); }}
                  className="flex items-center text-sm text-midBlue hover:text-darkBlue font-semibold"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 mr-1"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg> Copia Testo
                </button>
              )}
            </div>
            
            <div className="p-6 flex-1 overflow-auto bg-white rounded-b-xl prose prose-sm max-w-none">
              {status === 'idle' && (
                <div className="h-full flex flex-col items-center justify-center text-gray-400">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-12 h-12 mb-3"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>
                  <p>Clicca su "Genera Relazione" per iniziare.</p>
                </div>
              )}
              
              {status === 'loading' && (
                <div className="h-full flex flex-col items-center justify-center text-accent animate-pulse">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-12 h-12 mb-3 animate-spin"><line x1="12" x2="12" y1="2" y2="6"/><line x1="12" x2="12" y1="18" y2="22"/><line x1="4.93" x2="7.76" y1="4.93" y2="7.76"/><line x1="16.24" x2="19.07" y1="16.24" y2="19.07"/><line x1="2" x2="6" y1="12" y2="12"/><line x1="18" x2="22" y1="12" y2="12"/><line x1="4.93" x2="7.76" y1="19.07" y2="16.24"/><line x1="16.24" x2="19.07" y1="7.76" y2="4.93"/></svg>
                  <p>Elaborazione dei dati da parte di Claude...</p>
                </div>
              )}

              {status === 'error' && (
                <div className="h-full flex flex-col items-center justify-center text-red-500">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-12 h-12 mb-3"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
                  <h4 className="font-bold">Errore di comunicazione con le API</h4>
                  <p className="text-center mt-2 text-sm">{erroreMsg}</p>
                </div>
              )}

              {status === 'success' && (
                <div className="whitespace-pre-wrap text-gray-800" dangerouslySetInnerHTML={{
                  // Un renderer Markdown rudimentale (in assenza di librerie esterne)
                  __html: reportTesto
                    .replace(/^### (.*$)/gim, '<h3 class="text-lg font-bold mt-4 mb-2">$1</h3>')
                    .replace(/^## (.*$)/gim, '<h2 class="text-xl font-bold mt-6 mb-3 text-midBlue">$1</h2>')
                    .replace(/^# (.*$)/gim, '<h1 class="text-2xl font-black mt-4 mb-4 text-darkBlue">$1</h1>')
                    .replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>')
                    .replace(/\*(.*)\*/gim, '<em>$1</em>')
                    .replace(/\n/gim, '<br />')
                }} />
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
