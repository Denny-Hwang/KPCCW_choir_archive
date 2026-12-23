import { readFileSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'
import { beforeEach, describe, expect, it } from 'vitest'
import { GS_FILES } from './gs-files'

/**
 * Apps Script 쓰기 엔드포인트(§12.2)를 가짜 스프레드시트 위에서 실제로 돌려 본다.
 *
 * 이 경로는 시트의 드롭다운을 우회하므로, 곡명 실재 확인·중복 행 방지·연습 중복 방지를
 * 스크립트가 직접 해야 한다. 그 규칙이 조용히 무너지면 총무가 시트에서 손으로 되돌려야 하니
 * 여기서 잡는다. 셀 API는 getRange/getValues/setValues/setValue만 쓰도록 좁혀 두었다.
 */

type Cell = unknown

class FakeSheet {
  constructor(public name: string, public rows: Cell[][]) {}
  getName() { return this.name }
  getLastRow() { return this.rows.length }
  getLastColumn() { return this.rows[0]?.length ?? 0 }
  getMaxRows() { return this.rows.length + 100 }
  setFrozenRows() {}
  getRange(row: number, col: number, numRows = 1, numCols = 1) {
    const sheet = this
    return {
      getValues() {
        const out: Cell[][] = []
        for (let r = 0; r < numRows; r++) {
          const line = sheet.rows[row - 1 + r] ?? []
          out.push(Array.from({ length: numCols }, (_, c) => line[col - 1 + c] ?? ''))
        }
        return out
      },
      setValues(values: Cell[][]) {
        values.forEach((line, r) => {
          const idx = row - 1 + r
          while (sheet.rows.length <= idx) sheet.rows.push([])
          line.forEach((v, c) => {
            sheet.rows[idx][col - 1 + c] = v
          })
        })
        return this
      },
      setFontWeight() {
        return this
      },
      setValue(v: Cell) {
        this.setValues([[v]])
      },
    }
  }
}

class FakeSpreadsheet {
  sheets: Record<string, FakeSheet>
  constructor(sheets: FakeSheet[]) {
    this.sheets = Object.fromEntries(sheets.map((s) => [s.name, s]))
  }
  getSheetByName(name: string) { return this.sheets[name] ?? null }
  insertSheet(name: string) {
    this.sheets[name] = new FakeSheet(name, [])
    return this.sheets[name]
  }
  getSpreadsheetTimeZone() { return 'America/Los_Angeles' }
}

/** 시트 날짜 셀 흉내. 자정 UTC로 두고 formatDate도 UTC로 읽어 시간대 문제를 테스트 밖으로 뺀다. */
function utcDate(key: string): Date {
  return new Date(`${key}T00:00:00Z`)
}

function formatDate(d: Date, _tz: string, pattern: string): string {
  const p = (n: number) => String(n).padStart(2, '0')
  const map: Record<string, string> = {
    yyyy: String(d.getUTCFullYear()),
    'yyyy-MM-dd': `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`,
    'HH:mm': `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`,
  }
  return map[pattern] ?? pattern
}

const SERVICE_HEADERS = ['찬양일', '예배구분', '곡1', '곡2', '곡3', 'S인원', 'A인원', 'T인원', 'B인원', '세션', '기록영상URL', '메모']
const REHEARSAL_HEADERS = ['찬양일', '연습일', '시각', '구분', '장소', '메모']

function fixture() {
  return new FakeSpreadsheet([
    new FakeSheet('songs', [
      ['곡코드', '표시명', '제목'],
      ['중47-01', '가곡 (중47-01)', '가곡'],
      ['중47-02', '나곡 (중47-02)', '나곡'],
      ['중47-03', '다곡 (중47-03)', '다곡'],
      ['중47-04', '라곡 (중47-04)', '라곡'],
    ]),
    new FakeSheet('services', [
      SERVICE_HEADERS,
      [utcDate('2026-10-25'), '주일', '가곡 (중47-01)', '', '', '', '', '', '', '', '', ''],
      [utcDate('2026-08-23'), '주일', '나곡 (중47-02)', '다곡 (중47-03)', '라곡 (중47-04)', '', '', '', '', '', '', ''],
    ]),
    new FakeSheet('practice_links', [
      ['표시명', '파트', 'URL', '시작초', '올린이', '출처', '검증'],
      ['가곡 (중47-01)', '합창', 'https://youtu.be/aaa', '', '', 'youtube_channel', false],
      ['가곡 (중47-01)', '소프라노', 'https://youtu.be/bbb', '', '', 'youtube_channel', false],
      ['가곡 (중47-01)', '소프라노', 'https://youtu.be/ccc', '', '', 'manual', true],
    ]),
    new FakeSheet('rehearsals', [
      REHEARSAL_HEADERS,
      [utcDate('2026-10-25'), utcDate('2026-10-11'), '13:30', '주일', '', ''],
    ]),
    new FakeSheet('config', [
      ['키', '값'],
      ['앱_제목', '테스트 성가대'],
      ['앱편집키', 'Secret'],
    ]),
  ])
}

function load() {
  let lockFree = true
  const state = { ss: fixture(), validationsInstalled: 0, setLockFree: (v: boolean) => { lockFree = v } }
  const sandbox: Record<string, any> = {
    SpreadsheetApp: {
      DataValidationCriteria: { VALUE_IN_RANGE: 'VALUE_IN_RANGE', VALUE_IN_LIST: 'VALUE_IN_LIST' },
      getActiveSpreadsheet: () => state.ss,
    },
    LockService: {
      getScriptLock: () => ({ tryLock: () => lockFree, releaseLock: () => {} }),
    },
    Utilities: {
      parseDate: (key: string) => utcDate(key),
      formatDate,
    },
    ContentService: {
      MimeType: { JSON: 'JSON' },
      createTextOutput: (text: string) => ({ setMimeType: () => ({ text }) }),
    },
  }
  createContext(sandbox)
  for (const file of GS_FILES) {
    runInContext(readFileSync(new URL('../../apps-script/' + file, import.meta.url), 'utf8'), sandbox)
  }
  // 드롭다운 다시 심기는 진짜 시트 API가 필요하다. 불렸는지만 센다.
  sandbox.installValidations_ = () => { state.validationsInstalled++ }
  return { gs: sandbox, state }
}

function post(gs: Record<string, any>, body: unknown) {
  const out = gs.doPost({ postData: { contents: JSON.stringify(body) } })
  return JSON.parse(out.text)
}

const basePayload = {
  찬양일: '2026-11-22',
  예배구분: '주일',
  곡: ['나곡 (중47-02)'],
  rehearsals: [
    { 연습일: '2026-11-08', 시각: '13:30', 구분: '주일', 장소: '' },
    { 연습일: '2026-11-15', 시각: '13:30', 구분: '주일', 장소: '' },
    { 연습일: '2026-11-18', 시각: '20:00', 구분: '수요일', 장소: '' },
  ],
}

describe('doPost / handleWrite_', () => {
  let gs: Record<string, any>
  let state: ReturnType<typeof load>['state']
  beforeEach(() => {
    ;({ gs, state } = load())
  })

  it('키가 틀리면 아무것도 쓰지 않는다', () => {
    const r = post(gs, { key: 'wrong', action: 'applyPlan', payload: basePayload })
    expect(r.ok).toBe(false)
    expect(r.error).toContain('편집 키')
    expect(state.ss.sheets.services.rows).toHaveLength(3)
  })

  it('키는 config 시트의 앱편집키이고 대소문자·앞뒤 공백을 가리지 않는다', () => {
    expect(post(gs, { key: ' SECRET ', action: 'applyPlan', payload: basePayload }).ok).toBe(true)
  })

  it('config에 앱편집키 행이 없거나 비어 있으면 기본값 selah', () => {
    state.ss.sheets.config.rows = [['키', '값'], ['앱_제목', '테스트 성가대']]
    expect(post(gs, { key: 'wrong', action: 'applyPlan', payload: basePayload }).ok).toBe(false)
    expect(post(gs, { key: 'Selah', action: 'applyPlan', payload: basePayload }).ok).toBe(true)

    state.ss.sheets.config.rows = [['키', '값'], ['앱편집키', '  ']]
    expect(post(gs, { key: 'selah', action: 'applyPlan', payload: { ...basePayload, 찬양일: '2026-12-27' } }).ok).toBe(true)
  })

  it('틀린 키의 오류는 어느 시트의 어느 값을 보라고 말한다', () => {
    expect(post(gs, { key: 'wrong', action: 'applyPlan', payload: basePayload }).error).toContain('앱편집키')
  })

  it('GET 응답의 config에는 앱편집키가 나가지 않는다', () => {
    // 앱을 여는 누구나 이 JSON을 본다. 다른 설정은 그대로 나가야 한다.
    const payload = JSON.parse(gs.doGet().text)
    const keys = payload.config.map((row: { 키: string }) => row['키'])
    expect(keys).toContain('앱_제목')
    expect(keys).not.toContain('앱편집키')
    expect(JSON.stringify(payload)).not.toContain('Secret')
  })

  it('모르는 동작은 거부한다', () => {
    expect(post(gs, { key: 'secret', action: 'deleteEverything' }).ok).toBe(false)
  })

  it('본문이 JSON이 아니어도 JSON으로 답한다', () => {
    const out = gs.doPost({ postData: { contents: '<html>' } })
    expect(JSON.parse(out.text).ok).toBe(false)
  })

  it('다른 쓰기가 잠그고 있으면 기다리라고 한다', () => {
    state.setLockFree(false)
    const r = post(gs, { key: 'secret', action: 'applyPlan', payload: basePayload })
    expect(r.ok).toBe(false)
    expect(r.error).toContain('진행 중')
  })
})

describe('verifyLink_', () => {
  let gs: Record<string, any>
  let state: ReturnType<typeof load>['state']
  const verify = (payload: unknown) => post(gs, { key: 'secret', action: 'verifyLink', payload })
  const rows = () => state.ss.sheets.practice_links.rows
  beforeEach(() => {
    ;({ gs, state } = load())
  })

  it('(표시명, 파트, URL)로 찾은 줄의 검증만 켠다', () => {
    const r = verify({ 표시명: '가곡 (중47-01)', 파트: '합창', URL: 'https://youtu.be/aaa', 검증: true })
    expect(r).toEqual({ ok: true, updated: 1, 검증: true })
    expect(rows()[1][6]).toBe(true)
    expect(rows()[2][6]).toBe(false)
    expect(rows()[1].slice(0, 6)).toEqual(['가곡 (중47-01)', '합창', 'https://youtu.be/aaa', '', '', 'youtube_channel'])
  })

  it('같은 곡·파트에 링크가 둘이면 URL이 맞는 줄만 건드린다', () => {
    verify({ 표시명: '가곡 (중47-01)', 파트: '소프라노', URL: 'https://youtu.be/bbb', 검증: true })
    expect(rows()[2][6]).toBe(true)
    expect(rows()[3][6]).toBe(true)
  })

  it('끄는 것도 받는다', () => {
    const r = verify({ 표시명: '가곡 (중47-01)', 파트: '소프라노', URL: 'https://youtu.be/ccc', 검증: false })
    expect(r).toMatchObject({ ok: true, 검증: false })
    expect(rows()[3][6]).toBe(false)
  })

  it('검증을 안 주면 켜는 것으로 본다', () => {
    verify({ 표시명: '가곡 (중47-01)', 파트: '합창', URL: 'https://youtu.be/aaa' })
    expect(rows()[1][6]).toBe(true)
  })

  it('줄을 못 찾으면 어느 줄인지 말하고 아무것도 바꾸지 않는다', () => {
    const before = JSON.stringify(rows())
    const r = verify({ 표시명: '가곡 (중47-01)', 파트: '알토', URL: 'https://youtu.be/zzz', 검증: true })
    expect(r.ok).toBe(false)
    expect(r.error).toContain('알토')
    expect(JSON.stringify(rows())).toBe(before)
  })

  it('표시명·파트·URL이 빠지면 거부한다', () => {
    expect(verify({ 표시명: '가곡 (중47-01)', 파트: '합창' }).ok).toBe(false)
  })

  it('키가 틀리면 거부한다', () => {
    expect(post(gs, { key: 'nope', action: 'verifyLink', payload: { 표시명: 'x', 파트: 'y', URL: 'z' } }).ok).toBe(false)
    expect(rows()[1][6]).toBe(false)
  })
})

describe('applyPlan_', () => {
  let gs: Record<string, any>
  let state: ReturnType<typeof load>['state']
  const apply = (payload: unknown) => post(gs, { key: 'secret', action: 'applyPlan', payload })
  beforeEach(() => {
    ;({ gs, state } = load())
  })

  it('새 찬양일이면 services 한 행과 연습 행들을 헤더 이름대로 붙인다', () => {
    const r = apply(basePayload)
    expect(r).toMatchObject({ ok: true, service: 'created', songsAdded: ['나곡 (중47-02)'], rehearsalsAdded: 3, rehearsalsSkipped: 0 })

    const services = state.ss.sheets.services.rows
    expect(services).toHaveLength(4)
    const added = services[3]
    expect(formatDate(added[0] as Date, '', 'yyyy-MM-dd')).toBe('2026-11-22')
    expect(added.slice(1, 5)).toEqual(['주일', '나곡 (중47-02)', '', ''])
    expect(added).toHaveLength(SERVICE_HEADERS.length)

    const rehearsals = state.ss.sheets.rehearsals.rows
    expect(rehearsals).toHaveLength(5)
    expect(rehearsals.slice(2).map((row) => [formatDate(row[1] as Date, '', 'yyyy-MM-dd'), row[2], row[3]])).toEqual([
      ['2026-11-08', '13:30', '주일'],
      ['2026-11-15', '13:30', '주일'],
      ['2026-11-18', '20:00', '수요일'],
    ])
    // 드롭다운 범위가 굳어 새 곡을 거부하는 일을 막기 위해 규칙을 다시 심는다.
    expect(state.validationsInstalled).toBe(1)
  })

  it('열 순서가 달라도 이름대로 채운다', () => {
    state.ss.sheets.services.rows = [['예배구분', '메모', '곡1', '찬양일', '곡2', '곡3']]
    const r = apply(basePayload)
    expect(r.ok).toBe(true)
    const row = state.ss.sheets.services.rows[1]
    expect(row[0]).toBe('주일')
    expect(row[2]).toBe('나곡 (중47-02)')
    expect(formatDate(row[3] as Date, '', 'yyyy-MM-dd')).toBe('2026-11-22')
  })

  it('같은 (찬양일, 예배구분) 행이 있으면 새 행 대신 빈 곡 칸을 채운다', () => {
    const r = apply({
      ...basePayload,
      찬양일: '2026-10-25',
      곡: ['다곡 (중47-03)'],
      rehearsals: [
        { 연습일: '2026-10-11', 시각: '13:30', 구분: '주일', 장소: '' },
        { 연습일: '2026-10-18', 시각: '13:30', 구분: '주일', 장소: '' },
      ],
    })
    expect(r).toMatchObject({ ok: true, service: 'updated', songsAdded: ['다곡 (중47-03)'], rehearsalsAdded: 1, rehearsalsSkipped: 1 })
    const services = state.ss.sheets.services.rows
    expect(services).toHaveLength(3)
    expect(services[1].slice(2, 5)).toEqual(['가곡 (중47-01)', '다곡 (중47-03)', ''])
    expect(state.ss.sheets.rehearsals.rows).toHaveLength(3)
  })

  it('예배구분이 다르면 다른 행이다', () => {
    const r = apply({ ...basePayload, 찬양일: '2026-10-25', 예배구분: '저녁' })
    expect(r.service).toBe('created')
    expect(state.ss.sheets.services.rows).toHaveLength(4)
  })

  it('이미 그 날에 있는 곡은 건너뛰고 아무것도 바꾸지 않는다', () => {
    const before = JSON.stringify(state.ss.sheets.services.rows)
    const r = apply({ ...basePayload, 찬양일: '2026-10-25', 곡: ['가곡 (중47-01)'], rehearsals: [] })
    expect(r).toMatchObject({ ok: true, service: 'updated', songsAdded: [], songsSkipped: ['가곡 (중47-01)'] })
    expect(JSON.stringify(state.ss.sheets.services.rows)).toBe(before)
  })

  it('곡 세 칸이 다 차 있으면 거부하고 시트를 건드리지 않는다', () => {
    const before = JSON.stringify(state.ss.sheets.services.rows)
    const r = apply({ ...basePayload, 찬양일: '2026-08-23', 곡: ['가곡 (중47-01)'] })
    expect(r.ok).toBe(false)
    expect(r.error).toContain('빈 곡 칸')
    expect(JSON.stringify(state.ss.sheets.services.rows)).toBe(before)
  })

  it('songs에 없는 곡명은 이름을 짚어 거부한다', () => {
    const r = apply({ ...basePayload, 곡: ['없는곡 (중99-01)'] })
    expect(r.ok).toBe(false)
    expect(r.error).toContain('없는곡 (중99-01)')
    expect(state.ss.sheets.services.rows).toHaveLength(3)
  })

  it('찬양일이 날짜가 아니거나 곡이 없으면 거부한다', () => {
    expect(apply({ ...basePayload, 찬양일: '10월 25일' }).ok).toBe(false)
    expect(apply({ ...basePayload, 곡: [] }).ok).toBe(false)
    expect(apply({ ...basePayload, 곡: ['가곡 (중47-01)', '나곡 (중47-02)', '다곡 (중47-03)', '라곡 (중47-04)'] }).ok).toBe(false)
  })

  it('날짜가 아닌 연습일은 조용히 버린다', () => {
    const r = apply({ ...basePayload, rehearsals: [{ 연습일: '언젠가', 시각: '13:30', 구분: '주일', 장소: '' }] })
    expect(r.ok).toBe(true)
    expect(r.rehearsalsAdded).toBe(0)
  })
})

describe('addLink_', () => {
  let gs: Record<string, any>
  let state: ReturnType<typeof load>['state']
  const add = (payload: unknown) => post(gs, { key: 'secret', action: 'addLink', payload })
  const rows = () => state.ss.sheets.practice_links.rows
  beforeEach(() => {
    ;({ gs, state } = load())
  })

  it('빠진 파트에 사람이 찾은 영상을 확인된 상태로 붙인다', () => {
    const r = add({ 표시명: '가곡 (중47-01)', 파트: '알토', URL: 'https://www.youtube.com/watch?v=AbCdEfGhIjK&si=x' })
    expect(r).toEqual({ ok: true, added: 1, URL: 'https://youtu.be/AbCdEfGhIjK' })
    expect(rows().at(-1)).toEqual(['가곡 (중47-01)', '알토', 'https://youtu.be/AbCdEfGhIjK', '', '앱', 'manual', true])
    expect(state.validationsInstalled).toBe(1)
  })

  it('같은 곡·파트·영상이 이미 있으면 붙이지 않는다', () => {
    const before = rows().length
    expect(add({ 표시명: '가곡 (중47-01)', 파트: '합창', URL: 'https://youtu.be/aaa' }).ok).toBe(false) // 'aaa'는 ID가 아니다
    add({ 표시명: '가곡 (중47-01)', 파트: '테너', URL: 'https://youtu.be/AbCdEfGhIjK' })
    const r = add({ 표시명: '가곡 (중47-01)', 파트: '테너', URL: 'AbCdEfGhIjK' })
    expect(r).toMatchObject({ ok: true, added: 0 })
    expect(rows().length).toBe(before + 1)
  })

  it('없는 곡, 없는 파트, 유튜브가 아닌 주소는 거부한다', () => {
    const before = JSON.stringify(rows())
    expect(add({ 표시명: '없는 곡', 파트: '알토', URL: 'AbCdEfGhIjK' }).error).toContain('없는 곡')
    expect(add({ 표시명: '가곡 (중47-01)', 파트: '지휘', URL: 'AbCdEfGhIjK' }).ok).toBe(false)
    expect(add({ 표시명: '가곡 (중47-01)', 파트: '알토', URL: 'https://example.com' }).error).toContain('유튜브')
    expect(JSON.stringify(rows())).toBe(before)
  })
})

describe('nextServiceReadiness_ (주간 자동 점검)', () => {
  it('다음 찬양의 곡마다 빠진 파트·확인 대기·연습 일정을 짚는다', () => {
    const { gs } = load()
    const r = gs.nextServiceReadiness_(gs.SpreadsheetApp.getActiveSpreadsheet(), '2026-10-12')
    expect(r.date).toBe('2026-10-25')
    const text = r.lines.join('\n')
    expect(text).toContain('가곡 (중47-01)')
    // 합창은 미확인 링크뿐, 소프라노는 확인된 것이 하나 있다. 알토~베이스는 없다.
    expect(text).toContain('영상 없음: 알토, 테너, 베이스')
    expect(text).toContain('확인 대기(공지에서 빠짐): 합창')
    expect(text).not.toContain('확인 대기(공지에서 빠짐): 합창, 소프라노')
    expect(text).toContain('연습 1회 (남은 연습 0회)')
    expect(r.problems).toBe(2)
  })

  it('다음 찬양일이 없으면 그것부터 말한다', () => {
    const { gs } = load()
    const r = gs.nextServiceReadiness_(gs.SpreadsheetApp.getActiveSpreadsheet(), '2027-01-01')
    expect(r.lines[0]).toContain('다음 찬양일이 시트에 없습니다')
    expect(r.problems).toBe(1)
  })
})

describe('readSheet_의 빈 행', () => {
  it('꺼진 체크박스만 있는 행은 내보내지 않는다', () => {
    // 검증·보유 체크박스는 시트 맨 끝 행까지 깔려 있다. 그 빈 행들이 JSON에 실리면
    // 폰이 매번 수천 행을 더 받고, 주간 점검이 그것을 "버려진 행"으로 세어 늘 실패한다.
    const { gs, state } = load()
    const links = state.ss.sheets.practice_links
    const before = (gs.readSheet_(state.ss, 'practice_links', 'America/Los_Angeles') as unknown[]).length
    for (let i = 0; i < 50; i++) links.rows.push(['', '', '', '', '', '', false])
    const rows = gs.readSheet_(state.ss, 'practice_links', 'America/Los_Angeles') as Array<Record<string, unknown>>
    expect(rows).toHaveLength(before)
    expect(rows.every((r) => r['표시명'])).toBe(true)
  })

  it('검증이 꺼진 진짜 행은 그대로 내보낸다', () => {
    const { gs, state } = load()
    const rows = gs.readSheet_(state.ss, 'practice_links', 'America/Los_Angeles') as Array<Record<string, unknown>>
    expect(rows.filter((r) => r['검증'] === false)).toHaveLength(2)
  })

  it('GET 응답에도 빈 행이 실리지 않는다', () => {
    const { gs, state } = load()
    const before = JSON.parse(gs.doGet().text).practiceLinks.length
    for (let i = 0; i < 50; i++) state.ss.sheets.practice_links.rows.push(['', '', '', '', '', '', false])
    expect(JSON.parse(gs.doGet().text).practiceLinks).toHaveLength(before)
  })
})

describe('config 비밀 행', () => {
  it('알림메일은 GET 응답에 나가지 않는다', () => {
    const { gs, state } = load()
    state.ss.sheets.config.rows.push(['알림메일', 'someone@example.com'])
    const rows = gs.readSheet_(state.ss, 'config', 'America/Los_Angeles') as Array<Record<string, unknown>>
    expect(rows.map((r) => r['키'])).not.toContain('알림메일')
    expect(rows.map((r) => r['키'])).not.toContain('앱편집키')
  })
})

describe('_변경기록', () => {
  it('앱의 쓰기마다 편집자·동작·내용·결과를 남기고, 키는 남기지 않는다', () => {
    const { gs, state } = load()
    post(gs, {
      key: 'secret',
      editor: '김총무',
      action: 'addLink',
      payload: { 표시명: '가곡 (중47-01)', 파트: '알토', URL: 'https://youtu.be/AbCdEfGhIjK' },
    })
    const log = state.ss.sheets['_변경기록'].rows
    expect(log[0]).toEqual(['시각', '편집자', '동작', '내용', '결과'])
    expect(log[1].slice(1)).toEqual(['김총무', 'addLink', '가곡 (중47-01) / 알토 ← https://youtu.be/AbCdEfGhIjK', '성공'])
    expect(JSON.stringify(log)).not.toContain('secret')
  })

  it('키가 틀린 시도도 남긴다', () => {
    const { gs, state } = load()
    post(gs, { key: 'guess', action: 'verifyLink', payload: { 표시명: 'x', 파트: '합창', URL: 'u' } })
    const log = state.ss.sheets['_변경기록'].rows
    expect(log[1][1]).toBe('(이름 없음)')
    expect(String(log[1][4])).toContain('편집 키가 맞지 않습니다')
    expect(JSON.stringify(log)).not.toContain('guess')
  })
})

describe('writeKeyIsDefault', () => {
  it('편집 키가 기본값인지만 알리고 키는 내보내지 않는다', () => {
    const { gs, state } = load()
    expect(gs.buildPayload_().writeKeyIsDefault).toBe(false) // fixture 키는 Secret
    state.ss.sheets.config.rows = state.ss.sheets.config.rows.filter((r) => r[0] !== '앱편집키')
    const payload = gs.buildPayload_()
    expect(payload.writeKeyIsDefault).toBe(true)
    expect(JSON.stringify(payload)).not.toContain('selah')
  })
})
