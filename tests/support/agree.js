// Stands in for the database's list query of parents' answers (REST runQuery): answers from the stand-in's records.
// Only a query on `code == X` AND `type == 'Parent agreement'` is answered; any other query goes on to the next route.
async function routeAnswerList(context, page) {
  await context.route(/documents:runQuery/, async route => {
    let body = {};
    try { body = JSON.parse(route.request().postData() || '{}'); } catch (e) { /* not ours */ }
    const filters = (((body.structuredQuery || {}).where || {}).compositeFilter || {}).filters || [];
    const val = f => { const x = filters.find(q => q.fieldFilter && q.fieldFilter.field.fieldPath === f); return x ? (x.fieldFilter.value || {}).stringValue : undefined; };
    const code = val('code');
    if (!code || val('type') !== 'Parent agreement') { await route.fallback(); return; }
    const docs = await page.evaluate(c => window.__fakeDocs.filter(d => d.code === c && d.type === 'Parent agreement')
      .map(d => ({ id: d.__id, sentAt: d.sentAt && typeof d.sentAt === 'object' && 'ms' in d.sentAt ? new Date(d.sentAt.ms).toISOString() : d.sentAt })), code);
    route.fulfill({ contentType: 'application/json', body: JSON.stringify(docs.map(d => ({ document: {
      name: 'projects/p/databases/(default)/documents/results/' + d.id,
      fields: d.sentAt ? { sentAt: { timestampValue: d.sentAt } } : {} } }))) });
  });
}
module.exports = { routeAnswerList };
