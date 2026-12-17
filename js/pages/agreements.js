/* Parents' agreement — the teacher's page (agreements.html, opened from Settings).
   Loaded on every page in the background, so at load it only defines functions. */
function renderAgreements() {
  const wrap = document.getElementById('agWrap');
  if (!wrap) return;
  wrap.innerHTML = '<p class="ag-intro">Parents read your rules and punishments, agree, sign and add a photo of their face. Only you can open their answers.</p>';
}
taOnTab('agreements', renderAgreements);
taStartPage('agreements');
