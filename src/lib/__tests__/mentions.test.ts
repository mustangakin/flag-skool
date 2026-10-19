import { describe, expect, test } from 'vitest'
import {
  activeMentionQuery,
  insertMention,
  memberHandlesToNotify,
  mentionsCohost,
  parseMentions,
} from '@/lib/mentions'

describe('parseMentions', () => {
  test('finds handles at the start, mid-sentence and after punctuation', () => {
    expect(parseMentions('@ada hi (@bola-k) and,@chi-dera!')).toEqual(['ada', 'bola-k', 'chi-dera'])
  })

  test('lowercases and dedupes in first-seen order', () => {
    expect(parseMentions('@Ada and @ada and @Bola')).toEqual(['ada', 'bola'])
  })

  test('ignores emails and handles glued to a word', () => {
    expect(parseMentions('mail me at ada@example.com or x@ada')).toEqual([])
  })

  test('ignores mentions inside inline and fenced code', () => {
    expect(parseMentions('use `@ada` here\n```\n@bola\n```\nbut @chi')).toEqual(['chi'])
  })

  test('ignores handles that break the profile rule', () => {
    expect(parseMentions('@ab @-ada @ada- @' + 'a'.repeat(31))).toEqual([])
  })
})

describe('mentionsCohost / memberHandlesToNotify', () => {
  test('detects the assistant', () => {
    expect(mentionsCohost('Hey @CoHost, how do payouts work?')).toBe(true)
    expect(mentionsCohost('cohost without the at')).toBe(false)
  })

  test('never notifies the assistant as a member, and caps the list', () => {
    expect(memberHandlesToNotify('@cohost @aaa @bbb @ccc @ddd @eee @fff')).toEqual(['aaa', 'bbb', 'ccc', 'ddd', 'eee'])
  })
})

describe('activeMentionQuery / insertMention', () => {
  test('finds the partial mention at the caret', () => {
    const text = 'hello @co'
    expect(activeMentionQuery(text, text.length)).toEqual({ query: 'co', start: 6 })
  })

  test('opens right after a bare @', () => {
    expect(activeMentionQuery('hi @', 4)).toEqual({ query: '', start: 3 })
  })

  test('is null inside an email or after a space', () => {
    expect(activeMentionQuery('ada@ex', 6)).toBeNull()
    expect(activeMentionQuery('@ada done', 9)).toBeNull()
  })

  test('replaces the partial with the full handle and a trailing space', () => {
    const text = 'hello @co tail'
    const active = activeMentionQuery(text, 9)!
    expect(insertMention(text, active, 'cohost')).toEqual({ text: 'hello @cohost  tail', caret: 14 })
  })
})
