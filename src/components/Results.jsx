const { useState, useEffect, useMemo } = window.React;
// Accesso a Recharts tramite variabile globale UMD se presente
const { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } = window.Recharts || {};

window.Results = function Results() {
  const [data, setData] = useState(null);
  const [metodi, setMetodi] = useState(null);
  const [risultatiCalcolati, setRisultatiCalcolati] = useState({});
  const [risultatiDettagliati, setRisultatiDettagliati] = useState({});
  const [avvisi, setAvvisi] = useState([]);

  useEffect(() => {
    const project = window.ValutazioneDB.getActiveProject();
    if (project && project.data && project.metodi) {
      setData(project.data);
      setMetodi(project.metodi);
      calcolaTutto(project.data, project.metodi);
    }
  }, []);

  const calcolaTutto = (inputData, selMetodi) => {
    const res = {};
    const nuoviAvvisi = [];
    const engine = window.ValutazioneMethods;
    if (!engine) return;

    const metodiDaCalcolare = [selMetodi.principale, ...selMetodi.controllo];
    
    // Dati reali dai form
    const ce = inputData.contoEconomico || {};
    const prev = inputData.previsionali || {};
    const par = inputData.parametri;
    const bil = inputData.bilancio;

    // Rettifiche patrimoniali
    const rettificheAttivo = bil.rettificheAttivo || [];
    const rettifichePassivo = bil.rettifichePassivo || [];
    const kPrimoObj = engine.patrimoniale.calcolaSemplice(bil.pnContabile, rettificheAttivo, rettifichePassivo);
    const kPrimo = kPrimoObj.kPrimo;
    const dettagli = {};

    const ke = engine.wacc.calcolaKe(par.r0 / 100, par.premioRischio / 100, par.beta);
    const wacc = engine.wacc.calcolaWACC(par.kd / 100, par.t / 100, par.rapportoDebito / 100, ke);
    const g = par.g / 100;

    // === VALIDAZIONI (P0.2) ===
    if (g >= ke) nuoviAvvisi.push(`⚠️ Attenzione: g (${par.g}%) ≥ Ke (${(ke*100).toFixed(2)}%). Il Terminal Value del metodo Reddituale non è convergente. Riduci g.`);
    if (g >= wacc) nuoviAvvisi.push(`⚠️ Attenzione: g (${par.g}%) ≥ WACC (${(wacc*100).toFixed(2)}%). Il Terminal Value di DCF/EVA non è convergente. Riduci g.`);
    setAvvisi(nuoviAvvisi);

    const redditoNorm = ce.redditoNormalizzato || 0;
    const flussiReali = (prev.flussi && prev.flussi.length > 0)
      ? prev.flussi
      : Array(par.n || 3).fill({ nopat: 0, ammortamenti: 0, deltaCcn: 0, capex: 0 });
    const pfn = (bil.debitiFinanziari || 0) - (bil.liquide || 0);
    const cin = ce.cin || (bil.pnContabile + pfn);
    const surplusAsset = bil.surplusAsset || 0;
    const iPrimo = (par.iPrimo && par.iPrimo > 0) ? par.iPrimo / 100 : wacc + 0.02;

    metodiDaCalcolare.forEach(m => {
      switch(m) {
        case 'patrimoniale': {
          const intangibili = bil.intangibili || [];
          if (intangibili.length > 0 || surplusAsset > 0) {
            res.patrimoniale = engine.patrimoniale.calcolaComplesso(kPrimo, intangibili, surplusAsset).w;
          } else {
            res.patrimoniale = kPrimo;
          }
          break;
        }
        case 'reddituale': {
          const variante = selMetodi.redditualeVariante || 'crescita';
          if (variante === 'illimitata') res.reddituale = engine.reddituale.calcolaIllimitata(redditoNorm, ke);
          else if (variante === 'limitata') res.reddituale = engine.reddituale.calcolaLimitata(redditoNorm, ke, par.n);
          else res.reddituale = (g < ke) ? engine.reddituale.calcolaCrescita(redditoNorm, ke, g) : 0;
          break;
        }
        case 'misto':
          res.misto = engine.misto.calcolaMisto(kPrimo, redditoNorm, wacc, iPrimo, par.n, surplusAsset).w;
          break;
        case 'eva': {
          const evaResult = engine.eva.calcolaEVA(flussiReali, cin, wacc, g, pfn, surplusAsset);
          res.eva = evaResult.equityValue;
          dettagli.eva = evaResult;
          break;
        }
        case 'dcf': {
          if (g < wacc) {
            const dcfResult = engine.dcf.calcolaDCF(flussiReali, wacc, g, pfn, 0, surplusAsset);
            res.dcf = dcfResult.equityValue;
            dettagli.dcf = dcfResult;
          } else { res.dcf = 0; }
          break;
        }
        case 'multipli': {
          const mRes = engine.multipli.calcolaMultipli(
            { ebitda: ce.ebitda || 0, ebit: ce.ebit || 0, ricavi: ce.ricavi || 0, utile: ce.utileNetto || 0, pn: bil.pnContabile, pfn },
            { evEbitda: par.evEbitda || 0, evEbit: par.evEbit || 0, evRicavi: par.evRicavi || 0, pE: par.pE || 0, pBv: par.pBv || 0 },
            par.dlom / 100,
            surplusAsset
          );
          res.multipli = mRes.mediana || mRes.equityMedio;
          break;
        }
        default: break;
      }
    });

    setRisultatiDettagliati(dettagli);
    setRisultatiCalcolati(res);
  };

  const esportaExcel = () => {
    if (!window.XLSX) {
      alert("Libreria SheetJS non ancora caricata.");
      return;
    }
    const wb = window.XLSX.utils.book_new();
    
    // Foglio Riepilogo
    const ws_data = [
      ["Azienda", data?.azienda?.ragioneSociale || "N/A"],
      ["Data Riferimento", data?.azienda?.dataRiferimento || "N/A"],
      [""],
      ["Metodo", "Valore (EUR)"]
    ];
    Object.keys(risultatiCalcolati).forEach(k => {
      ws_data.push([k.toUpperCase(), Math.round(risultatiCalcolati[k])]);
    });
    
    const ws = window.XLSX.utils.aoa_to_sheet(ws_data);
    window.XLSX.utils.book_append_sheet(wb, ws, "Riepilogo");
    
    window.XLSX.writeFile(wb, "Valutazione_Azienda.xlsx");
  };

  const esportaPDF = () => {
    if (!window.jspdf) {
      alert("Libreria jsPDF non ancora caricata.");
      return;
    }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 20;
    let y = margin;

    const addPage = () => {
      doc.addPage();
      y = margin;
      addFooter(doc.internal.getCurrentPageInfo().pageNumber);
    };

    const addFooter = (pageNum) => {
      doc.setFontSize(8);
      doc.setTextColor(150);
      doc.text('ValutazioneApp — Piattaforma Professionale di Valutazione d\'Azienda', margin, pageH - 10);
      doc.text('Pagina ' + pageNum, pageW - margin, pageH - 10, { align: 'right' });
      doc.setTextColor(0);
    };

    const checkY = (needed = 20) => {
      if (y + needed > pageH - 20) addPage();
    };

    // === PAGINA 1: COPERTINA ===
    doc.setFillColor(26, 58, 92); // darkBlue
    doc.rect(0, 0, pageW, 60, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(24);
    doc.setFont(undefined, 'bold');
    doc.text('RELAZIONE DI VALUTAZIONE', pageW / 2, 25, { align: 'center' });
    doc.setFontSize(14);
    doc.setFont(undefined, 'normal');
    const ragSoc = data?.azienda?.ragioneSociale || 'Azienda N/A';
    doc.text(ragSoc, pageW / 2, 38, { align: 'center' });
    doc.setFontSize(10);
    doc.text('Data: ' + (data?.azienda?.dataRiferimento || new Date().toLocaleDateString('it-IT')), pageW / 2, 50, { align: 'center' });

    doc.setTextColor(0);
    y = 75;

    // Sezione Dati Aziendali
    doc.setFontSize(13);
    doc.setFont(undefined, 'bold');
    doc.setTextColor(37, 99, 168);
    doc.text('1. DATI AZIENDALI', margin, y); y += 8;
    doc.setFontSize(10); doc.setFont(undefined, 'normal'); doc.setTextColor(0);
    doc.text('Ragione Sociale: ' + ragSoc, margin, y); y += 6;
    doc.text('Settore ATECO: ' + (data?.azienda?.settore || 'N/D'), margin, y); y += 6;
    doc.text('Data di Riferimento: ' + (data?.azienda?.dataRiferimento || 'N/D'), margin, y); y += 6;
    if (data?.azienda?.descrizione) {
      const desc = doc.splitTextToSize('Descrizione: ' + data.azienda.descrizione, pageW - margin * 2);
      doc.text(desc, margin, y);
      y += desc.length * 5 + 4;
    }
    y += 6;

    // Sezione Parametri
    checkY(40);
    doc.setFontSize(13); doc.setFont(undefined, 'bold'); doc.setTextColor(37, 99, 168);
    doc.text('2. PARAMETRI DI VALUTAZIONE', margin, y); y += 8;
    doc.setFontSize(9); doc.setFont(undefined, 'normal'); doc.setTextColor(60);
    const par = data?.parametri || {};
    const engine = window.ValutazioneMethods;
    const ke = engine ? engine.wacc.calcolaKe(par.r0/100, par.premioRischio/100, par.beta) : 0;
    const wacc = engine ? engine.wacc.calcolaWACC(par.kd/100, par.t/100, par.rapportoDebito/100, ke) : 0;
    const parLines = [
      ['Risk-Free (r0)', (par.r0 || 0) + '%', 'Premio Rischio', (par.premioRischio || 0) + '%'],
      ['Beta Settoriale', par.beta || 0, 'Ke (CAPM)', (ke * 100).toFixed(2) + '%'],
      ['Kd (Costo Debito)', (par.kd || 0) + '%', 'WACC', (wacc * 100).toFixed(2) + '%'],
      ['g (crescita terminale)', (par.g || 0) + '%', 'n (anni)', par.n || 0],
      ['DLOM', (par.dlom || 0) + '%', 'Aliquota T', (par.t || 0) + '%'],
    ];
    parLines.forEach(row => {
      doc.text(row[0] + ': ' + row[1], margin, y);
      doc.text(row[2] + ': ' + row[3], margin + 85, y);
      y += 6;
    });
    y += 6;

    // Sezione Metodologia
    checkY(30);
    doc.setFontSize(13); doc.setFont(undefined, 'bold'); doc.setTextColor(37, 99, 168);
    doc.text('3. METODOLOGIA ADOTTATA', margin, y); y += 8;
    doc.setFontSize(10); doc.setFont(undefined, 'normal'); doc.setTextColor(0);
    doc.text('Metodo Principale: ' + (metodi?.principale?.toUpperCase() || 'N/D'), margin, y); y += 6;
    doc.text('Metodi di Controllo: ' + (metodi?.controllo?.join(', ').toUpperCase() || 'N/D'), margin, y); y += 6;
    if (metodi?.redditualeVariante && (metodi.principale === 'reddituale' || (metodi.controllo || []).includes('reddituale'))) {
      doc.text('Variante Reddituale: ' + metodi.redditualeVariante, margin, y); y += 6;
    }
    y += 6;

    // === PAGINA 2: RISULTATI ===
    addPage();
    doc.setFontSize(13); doc.setFont(undefined, 'bold'); doc.setTextColor(37, 99, 168);
    doc.text('4. RISULTATI DELLA VALUTAZIONE', margin, y); y += 10;

    // Tabella risultati
    const cols = ['Metodo', 'Equity Value (EUR)', 'Tipo'];
    const colW = [(pageW - margin * 2) * 0.5, (pageW - margin * 2) * 0.3, (pageW - margin * 2) * 0.2];
    doc.setFillColor(26, 58, 92);
    doc.rect(margin, y, pageW - margin * 2, 8, 'F');
    doc.setTextColor(255); doc.setFontSize(9); doc.setFont(undefined, 'bold');
    let cx = margin + 2;
    cols.forEach((c, i) => { doc.text(c, cx, y + 5.5); cx += colW[i]; });
    y += 8;

    doc.setFont(undefined, 'normal'); doc.setTextColor(0);
    Object.entries(risultatiCalcolati).forEach(([k, v], idx) => {
      const isPrinc = metodi?.principale === k;
      if (isPrinc) doc.setFillColor(232, 100, 10, 0.15);
      else doc.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 248 : 255);
      doc.rect(margin, y, pageW - margin * 2, 8, 'F');
      if (isPrinc) { doc.setFont(undefined, 'bold'); doc.setTextColor(232, 100, 10); }
      else { doc.setFont(undefined, 'normal'); doc.setTextColor(0); }
      let cx2 = margin + 2;
      const rowData = [
        k.toUpperCase() + (isPrinc ? ' (principale)' : ''),
        Math.round(v).toLocaleString('it-IT') + ' EUR',
        isPrinc ? 'PRINCIPALE' : 'CONTROLLO'
      ];
      rowData.forEach((d, i) => { doc.text(String(d), cx2, y + 5.5); cx2 += colW[i]; });
      y += 8;
    });
    y += 8;

    // Range di valori
    checkY(20);
    const vals = Object.values(risultatiCalcolati).filter(v => v > 0);
    if (vals.length > 1) {
      const minV = Math.min(...vals);
      const maxV = Math.max(...vals);
      doc.setFontSize(10); doc.setFont(undefined, 'bold');
      doc.text('Range di Valutazione: ' + Math.round(minV).toLocaleString('it-IT') + ' EUR — ' + Math.round(maxV).toLocaleString('it-IT') + ' EUR', margin, y); y += 8;
    }
    y += 6;

    // === NOTE DEL PERITO ===
    if (metodi?.notePerito && Object.values(metodi.notePerito).some(v => v)) {
      checkY(20);
      doc.setFontSize(13); doc.setFont(undefined, 'bold'); doc.setTextColor(37, 99, 168);
      doc.text('5. NOTE DEL PERITO', margin, y); y += 8;
      doc.setFontSize(10); doc.setFont(undefined, 'normal'); doc.setTextColor(0);
      Object.entries(metodi.notePerito).filter(([_, v]) => v).forEach(([m, nota]) => {
        checkY(20);
        doc.setFont(undefined, 'bold');
        doc.text('Metodo ' + m.toUpperCase() + ':', margin, y); y += 6;
        doc.setFont(undefined, 'normal');
        const lines = doc.splitTextToSize(nota, pageW - margin * 2);
        lines.forEach(line => { checkY(6); doc.text(line, margin, y); y += 5; });
        y += 4;
      });
    }

    // === DISCLAIMER ===
    checkY(30);
    doc.setFontSize(13); doc.setFont(undefined, 'bold'); doc.setTextColor(37, 99, 168);
    doc.text('6. LIMITI E ASSUNZIONI', margin, y); y += 8;
    doc.setFontSize(8); doc.setFont(undefined, 'normal'); doc.setTextColor(100);
    const disclaimer = 'La presente relazione e redatta a scopi informativi e si basa sui dati forniti dall\'utente. I risultati sono elaborati da ValutazioneApp e non costituiscono una perizia giurata ai sensi del d.lgs. 5/2006. Le proiezioni finanziarie sono soggette a incertezza e i risultati effettivi possono differire significativamente. Il perito e responsabile della verifica e della coerenza dei dati inseriti.';
    const discLines = doc.splitTextToSize(disclaimer, pageW - margin * 2);
    discLines.forEach(line => { checkY(5); doc.text(line, margin, y); y += 4.5; });

    // Footer prima pagina
    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      addFooter(p);
    }

    const filename = 'Valutazione_' + ragSoc.replace(/[^a-zA-Z0-9]/g, '_') + '_' + new Date().toISOString().slice(0,10) + '.pdf';
    doc.save(filename);
  };
  // OLD PDF PLACEHOLDER

  if (!data || !metodi) return <div className="p-8">Caricamento dati...</div>;

  const chartData = Object.keys(risultatiCalcolati).map(k => ({
    name: k.toUpperCase(),
    valore: Math.round(risultatiCalcolati[k]),
    isPrincipale: metodi.principale === k
  }));

  const formatterValue = (value) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(value);

  return (
    <div className="space-y-6 animate-in fade-in" id="pdf-content">
      <div className="flex justify-between items-end border-b-2 border-midBlue pb-4">
        <div>
          <h2 className="text-3xl font-bold text-darkBlue">Risultati della Valutazione</h2>
          <p className="text-gray-600 mt-1">{data.azienda.ragioneSociale || "Azienda N/A"} — {data.azienda.dataRiferimento || ""}</p>
        </div>
        <div className="flex space-x-2" data-html2canvas-ignore>
          <button onClick={esportaExcel} className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition shadow">
            <i data-lucide="file-spreadsheet" className="w-4 h-4"></i>
            <span>Esporta Excel</span>
          </button>
          <button onClick={esportaPDF} className="flex items-center space-x-2 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition shadow">
            <i data-lucide="file-pdf" className="w-4 h-4"></i>
            <span>Esporta PDF</span>
          </button>
        </div>
      </div>

      {/* Banner avvisi di validazione parametri */}
      {avvisi.length > 0 && (
        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-lg space-y-1">
          <p className="font-bold text-yellow-800 text-sm">⚠️ Avvisi di validazione parametri</p>
          {avvisi.map((a, i) => <p key={i} className="text-yellow-700 text-xs">{a}</p>)}
        </div>
      )}

      {/* FIX 6: Banner Equity Value negativo */}
      {Object.entries(risultatiCalcolati).some(([_, v]) => v < 0) && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-lg">
          <p className="font-bold text-red-800 text-sm">🔴 Attenzione: Uno o più metodi restituisce un Equity Value negativo</p>
          <div className="mt-2 text-xs text-red-700 space-y-1">
            {Object.entries(risultatiCalcolati).filter(([_, v]) => v < 0).map(([m, v]) => (
              <p key={m}>
                <strong>{m.toUpperCase()}</strong>: {Math.round(v).toLocaleString('it-IT')} EUR —
                Il debito finanziario netto supera il valore operativo dell'azienda (Enterprise Value &lt; PFN).
                L'azienda potrebbe essere tecnicamente insolvente secondo questo metodo.
              </p>
            ))}
          </div>
          <p className="text-xs text-red-500 mt-2">
            Verifica: debiti finanziari inseriti in Tab B, parametri di attualizzazione in Tab C, e flussi previsionali in Tab E.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Card Metodo Principale */}
        <div className="bg-white p-6 rounded-xl shadow-sm border-2 border-accent relative">
          <div className="absolute top-0 right-0 bg-accent text-white text-xs font-bold px-3 py-1 rounded-bl-lg rounded-tr-lg">
            PRINCIPALE
          </div>
          <h3 className="text-lg font-bold text-gray-500 mb-1">Metodo {metodi.principale.toUpperCase()}</h3>
          <p className="text-4xl font-black text-darkBlue mb-4">
            {risultatiCalcolati[metodi.principale] ? formatterValue(risultatiCalcolati[metodi.principale]) : "N/A"}
          </p>
          <div className="bg-grayBg p-3 rounded text-sm text-gray-600 font-mono">
            // Sintesi matematica e passaggi intermedi generati dal motore qui.
          </div>
        </div>

        {/* Elenco Metodi di Controllo */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-grayBorder flex flex-col justify-center">
          <h3 className="text-lg font-bold text-midBlue mb-4">Metodi di Controllo</h3>
          <div className="space-y-3">
            {metodi.controllo.map(m => (
              <div key={m} className="flex justify-between items-center border-b pb-2">
                <span className="font-semibold text-gray-700 uppercase">{m}</span>
                <span className="text-lg font-bold text-darkBlue">
                  {risultatiCalcolati[m] ? formatterValue(risultatiCalcolati[m]) : "N/A"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Grafico Bridge dei Valori */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-grayBorder mt-6">
        <h3 className="text-xl font-bold text-midBlue mb-6">Bridge dei Valori (Riconciliazione)</h3>
        <div className="h-80 w-full">
          {window.Recharts ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis tickFormatter={(val) => "€" + (val/1000) + "k"} />
                <Tooltip formatter={(val) => formatterValue(val)} />
                <Bar dataKey="valore" name="Equity Value" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.isPrincipale ? '#E8640A' : '#2563A8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center bg-gray-50 text-gray-400">
              Caricamento motore grafico...
            </div>
          )}
        </div>
      </div>

      {/* P1.6 — Analisi di Sensitività */}
      {data && metodi && (
        <div className="bg-white p-6 rounded-xl shadow-sm border border-grayBorder">
          <h3 className="text-xl font-bold text-midBlue mb-2">Analisi di Sensitività — WACC vs g</h3>
          <p className="text-sm text-gray-500 mb-4">Variazione del valore del metodo principale al variare del WACC e del tasso di crescita terminale (g). I valori sono in EUR migliaia.</p>
          {(() => {
            const engine = window.ValutazioneMethods;
            if (!engine) return null;
            const par = data.parametri;
            const ce = data.contoEconomico || {};
            const prev = data.previsionali || {};
            const bil = data.bilancio;
            const ke = engine.wacc.calcolaKe(par.r0/100, par.premioRischio/100, par.beta);
            const waccBase = engine.wacc.calcolaWACC(par.kd/100, par.t/100, par.rapportoDebito/100, ke);
            const pfn = bil.debitiFinanziari || 0;
            const flussiReali = (prev.flussi && prev.flussi.length > 0) ? prev.flussi : Array(par.n||3).fill({nopat:0,ammortamenti:0,deltaCcn:0,capex:0});
            const redditoNorm = ce.redditoNormalizzato || 0;

            const waccDeltas = [-0.02, -0.01, 0, 0.01, 0.02];
            const gDeltas    = [-0.01, -0.005, 0, 0.005, 0.01];
            const gBase = par.g / 100;

            const calcola = (waccVar, gVar) => {
              const w = waccBase + waccVar;
              const g = gBase + gVar;
              if (g >= w) return 'N/A';
              try {
                const m = metodi.principale;
                if (m === 'dcf') return Math.round(engine.dcf.calcolaDCF(flussiReali, w, g, pfn).equityValue / 1000);
                if (m === 'reddituale') return Math.round(engine.reddituale.calcolaCrescita(redditoNorm, ke + waccVar, g) / 1000);
                if (m === 'misto') {
                  const kPrimo = engine.patrimoniale.calcolaSemplice(bil.pnContabile, bil.rettificheAttivo||[], bil.rettifichePassivo||[]).kPrimo;
                  return Math.round(engine.misto.calcolaMisto(kPrimo, redditoNorm, w, w+0.02, par.n).w / 1000);
                }
                return '—';
              } catch(e) { return 'Err'; }
            };

            return (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr>
                      <th className="p-2 bg-darkBlue text-white text-left">WACC \ g</th>
                      {gDeltas.map(gd => (
                        <th key={gd} className={`p-2 text-center ${gd===0 ? 'bg-midBlue text-white' : 'bg-gray-100 text-gray-700'}`}>
                          g = {((gBase + gd)*100).toFixed(1)}%
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {waccDeltas.map(wd => (
                      <tr key={wd}>
                        <td className={`p-2 font-semibold ${wd===0 ? 'bg-midBlue text-white' : 'bg-gray-50 text-gray-700'}`}>
                          WACC = {((waccBase + wd)*100).toFixed(1)}%
                        </td>
                        {gDeltas.map(gd => {
                          const val = calcola(wd, gd);
                          const isBase = wd === 0 && gd === 0;
                          return (
                            <td key={gd} className={`p-2 text-center border border-gray-200 ${isBase ? 'bg-accent/10 font-bold text-accent' : ''} ${val === 'N/A' ? 'text-red-400' : 'text-gray-700'}`}>
                              {typeof val === 'number' ? val.toLocaleString('it-IT') + 'k' : val}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-xs text-gray-400 mt-2">* Valori in EUR/000. La cella arancione rappresenta il valore base. "N/A" indica g ≥ WACC (formula non convergente).</p>
              </div>
            );
          })()}
        </div>
      )}


      {/* P2.10 — Grafici Dettaglio DCF */}
      {risultatiDettagliati && risultatiDettagliati.dcf && risultatiDettagliati.dcf.risultatiAnnui && (
        <div className="bg-white p-6 rounded-xl shadow-sm border border-grayBorder">
          <h3 className="text-xl font-bold text-midBlue mb-2">Dettaglio DCF — Flussi per Anno</h3>
          <p className="text-sm text-gray-500 mb-4">Contributo di ciascun anno al valore totale dell'impresa (OFCF = NOPAT + Amm - ΔCCN - Capex).</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-darkBlue text-white">
                  <th className="p-2 text-left">Anno</th>
                  <th className="p-2 text-right">OFCF (EUR)</th>
                  <th className="p-2 text-right">PV(OFCF) (EUR)</th>
                </tr>
              </thead>
              <tbody>
                {risultatiDettagliati.dcf.risultatiAnnui.map(r => (
                  <tr key={r.anno} className={r.anno % 2 === 0 ? 'bg-gray-50' : 'bg-white'}>
                    <td className="p-2 font-semibold text-darkBlue">Anno {r.anno}</td>
                    <td className="p-2 text-right">{r.ofcf.toLocaleString('it-IT', {maximumFractionDigits:0})}</td>
                    <td className="p-2 text-right text-midBlue font-medium">{r.pvOfcf.toLocaleString('it-IT', {maximumFractionDigits:0})}</td>
                  </tr>
                ))}
                <tr className="bg-accent/10 font-bold">
                  <td className="p-2 text-accent">Terminal Value</td>
                  <td className="p-2 text-right text-gray-500">{Math.round(risultatiDettagliati.dcf.tv).toLocaleString('it-IT')}</td>
                  <td className="p-2 text-right text-accent">{Math.round(risultatiDettagliati.dcf.pvTv).toLocaleString('it-IT')}</td>
                </tr>
                <tr className="bg-darkBlue text-white font-bold">
                  <td className="p-2">Enterprise Value</td>
                  <td className="p-2"></td>
                  <td className="p-2 text-right">{Math.round(risultatiDettagliati.dcf.enterpriseValue).toLocaleString('it-IT')}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-400 mt-2">Equity Value (Enterprise Value - PFN) = {Math.round(risultatiDettagliati.dcf.equityValue).toLocaleString('it-IT')} EUR</p>
        </div>
      )}

      {/* P2.10 — Grafici Dettaglio EVA */}
      {risultatiDettagliati && risultatiDettagliati.eva && risultatiDettagliati.eva.risultatiAnnui && (
        <div className="bg-white p-6 rounded-xl shadow-sm border border-grayBorder">
          <h3 className="text-xl font-bold text-midBlue mb-2">Dettaglio EVA — Economic Value Added per Anno</h3>
          <p className="text-sm text-gray-500 mb-4">EVA = NOPAT - (WACC × Capitale Investito). Misura la creazione di valore anno per anno.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-darkBlue text-white">
                  <th className="p-2 text-left">Anno</th>
                  <th className="p-2 text-right">Capitale Inv. (EUR)</th>
                  <th className="p-2 text-right">NOPAT (EUR)</th>
                  <th className="p-2 text-right">ROIC (%)</th>
                  <th className="p-2 text-right">EVA (EUR)</th>
                  <th className="p-2 text-right">PV(EVA) (EUR)</th>
                </tr>
              </thead>
              <tbody>
                {risultatiDettagliati.eva.risultatiAnnui.map(r => (
                  <tr key={r.anno} className={r.anno % 2 === 0 ? 'bg-gray-50' : 'bg-white'}>
                    <td className="p-2 font-semibold text-darkBlue">Anno {r.anno}</td>
                    <td className="p-2 text-right">{Math.round(r.capitaleInvestito).toLocaleString('it-IT')}</td>
                    <td className="p-2 text-right">{Math.round(r.nopat).toLocaleString('it-IT')}</td>
                    <td className={`p-2 text-right font-medium ${r.roic > 0 ? 'text-green-600' : 'text-red-500'}`}>{(r.roic * 100).toFixed(1)}%</td>
                    <td className={`p-2 text-right font-bold ${r.eva > 0 ? 'text-green-600' : 'text-red-500'}`}>{Math.round(r.eva).toLocaleString('it-IT')}</td>
                    <td className="p-2 text-right text-midBlue">{Math.round(r.pvEVA).toLocaleString('it-IT')}</td>
                  </tr>
                ))}
                <tr className="bg-accent/10 font-bold">
                  <td className="p-2 text-accent" colSpan="4">Terminal Value EVA</td>
                  <td className="p-2 text-right text-gray-500">{Math.round(risultatiDettagliati.eva.tvEVA).toLocaleString('it-IT')}</td>
                  <td className="p-2 text-right text-accent">{Math.round(risultatiDettagliati.eva.pvTerminalValue).toLocaleString('it-IT')}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-400 mt-2">Equity Value = {Math.round(risultatiDettagliati.eva.equityValue).toLocaleString('it-IT')} EUR</p>
        </div>
      )}
      {/* P1.8 — Note del Perito */}
      {metodi && metodi.notePerito && Object.keys(metodi.notePerito).some(k => metodi.notePerito[k]) && (
        <div className="bg-white p-6 rounded-xl shadow-sm border border-grayBorder">
          <h3 className="text-xl font-bold text-midBlue mb-4">Note del Perito</h3>
          <div className="space-y-4">
            {Object.entries(metodi.notePerito).filter(([_, v]) => v).map(([metodo, nota]) => (
              <div key={metodo} className="border-l-4 border-midBlue pl-4">
                <h4 className="font-semibold text-darkBlue text-sm uppercase mb-1">Metodo {metodo}</h4>
                <p className="text-gray-700 text-sm whitespace-pre-line">{nota}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
