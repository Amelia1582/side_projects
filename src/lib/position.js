// 交換兩筆資料的順序
export async function swapPosition(store, table, a, b) {
  await store.update(table, a.id, { position: b.position })
  await store.update(table, b.id, { position: a.position })
}
