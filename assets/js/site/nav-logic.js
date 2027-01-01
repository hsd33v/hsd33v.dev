// Solo un panel abierto a la vez

export function togglePanel(open, id) {
  return open === id ? null : id;
}
