// START_MODULE_CONTRACT
//   ID: M-FRONT-FORMAT
//   PURPOSE: Форматирование дат и текста для интерфейса чата
//   SCOPE: Время сообщения, дата группы сообщений, склонение слов
//   DEPENDS: none
//   ROLE: LIB
//   MAP_MODE: EXPORTS
// END_MODULE_CONTRACT

// START_MODULE_MAP
//   formatTime — Время сообщения ЧЧ:ММ
//   formatDateTime — Полная дата и время
//   formatDayLabel — Заголовок дня («Сегодня», «Вчера», дата)
//   pluralizeRu — Правильная форма слова по числу
// END_MODULE_MAP

const timeFormatter = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' })
const dateFormatter = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: 'short', year: 'numeric' })
const fullFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatTime(iso: string): string {
  return timeFormatter.format(new Date(iso))
}

export function formatDateTime(iso: string): string {
  return fullFormatter.format(new Date(iso))
}

export function formatDayLabel(iso: string, now = new Date()): string {
  const date = new Date(iso)
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const dayDiff = Math.round((startOfToday - startOfDate) / 86_400_000)

  if (dayDiff === 0) return 'Сегодня'
  if (dayDiff === 1) return 'Вчера'
  return dateFormatter.format(date)
}

export function pluralizeRu(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}
