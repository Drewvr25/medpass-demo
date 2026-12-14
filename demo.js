// Browser-only walkthrough. No credentials, API requests or cross-device state.
(() => {
  const byId = id => document.getElementById(id);
  const onClick = (ids, fn) => ids.forEach(id => byId(id)?.addEventListener('click', fn));
  const clinic = './calma-clinic.html?direct=1';
  onClick(['home-btn-open-mar', 'home-unit-open-mar', 'footer-open-mar'], () => location.href = clinic);
  onClick(['home-nav-launch', 'home-btn-demo-pass', 'footer-demo-pass', 'footer-cta-mar'],
    () => location.href = clinic + '&demo=pass');
  onClick(['footer-open-audit'], () => location.href = clinic + '&demo=audit');
  document.querySelectorAll('.faq-trigger').forEach(btn => btn.addEventListener('click', () => {
    const open = btn.closest('.faq-item').classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
    btn.querySelector('.faq-toggle').textContent = open ? '×' : '+';
  }));

  const dialog = byId('generic-modal');
  let opener;
  function show(title, body) {
    opener = document.activeElement;
    byId('generic-modal-title').textContent = title;
    byId('generic-modal-body').innerHTML = body;
    dialog.classList.remove('hidden');
    byId('view-home').inert = true;
    byId('btn-close-generic-modal').focus();
  }
  function close() {
    dialog.classList.add('hidden');
    byId('view-home').inert = false;
    opener?.focus();
  }
  onClick(['btn-close-generic-modal'], close);
  dialog.addEventListener('click', e => { if (e.target === dialog) close(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !dialog.classList.contains('hidden')) close();
  });

  const samples = [['Resident wristband', 'DEMO-RES-4821'], ['Medication pack', 'DEMO-ORD-101']];
  const qr = id => window.MedPassQR.renderQrSvg(id, {sizePx: 94});
  byId('home-sample-qr').innerHTML = qr(samples[0][1]);
  onClick(['home-nav-labels', 'home-unit-open-labels', 'footer-open-labels'], () => {
    show('Sample QR labels', '<p>Fictional identifiers for demonstration only. Do not use for care.</p>' +
      samples.map(([title,id]) => '<div class="qr-label-card">' + qr(id) +
        '<div><strong>' + title + '</strong><br>' + id + '</div></div>').join('') +
      '<button id="print-samples" class="btn btn-primary no-print">Print samples</button>');
    onClick(['print-samples'], () => window.print());
  });
  onClick(['home-nav-epic','home-link-epic','footer-open-epic'], () =>
    show('Epic integration preview',
      '<p><strong>Example workflow · No network connection to Epic</strong></p>' +
      '<p>1. Read sample identity, orders, allergies and observations through the sandbox connector.</p>' +
      '<p>2. Check a sample order and document the outcome in the medication record.</p>' +
      '<p>3. Prepare an outbound HL7 message for interface testing. No record is sent from this demo.</p>'));
  onClick(['footer-open-hl7'], () => show('HL7 message preview',
    '<p>Illustrative fields from a simulated event. No message has been transmitted.</p>' +
    '<pre>Message type   RAS^O17\nResident ID    DEMO-RES-4821\nOrder ID       DEMO-ORD-101\nDestination    Offline preview</pre>'));
})();
