import {describe,it,expect} from 'vitest';
import {mergeMessages,canSendMessage,offerDecisionAllowed,offerDealAllowed,MESSAGE_PAGE_SIZE,type ThreadMessage} from '@/lib/messaging';
const message=(id:string,at:string):ThreadMessage=>({id,sender_id:'buyer',body:id,created_at:at,read_at:null});
describe('messaging and offers',()=>{
  it('keeps a stable chronological order across page overlaps and same-time messages',()=>{
    const a=message('a','2026-12-01T10:00:00Z'),b=message('b','2026-12-01T10:00:00Z'),c=message('c','2026-12-01T11:00:00Z');
    expect(mergeMessages([[c,b],[b,a]]).map(m=>m.id)).toEqual(['a','b','c']);
  });
  it('does not duplicate confirmed messages when a retry uses the same message ID',()=>{
    const m=message('retry-id','2026-12-01T10:00:00Z');expect(mergeMessages([[m],[m]])).toHaveLength(1);
  });
  it('rejects empty messages and messages exceeding the server limit',()=>{
    expect(canSendMessage('  ')).toBe(false);expect(canSendMessage('a'.repeat(2000))).toBe(true);expect(canSendMessage('a'.repeat(2001))).toBe(false);
  });
  it('only lets the seller decide a pending offer',()=>{
    expect(offerDecisionAllowed('pending',true)).toBe(true);expect(offerDecisionAllowed('pending',false)).toBe(false);expect(offerDecisionAllowed('accepted',true)).toBe(false);expect(offerDecisionAllowed('rejected',true)).toBe(false);
  });
  it('only enables accepted-offer handoff for participants',()=>{
    expect(offerDealAllowed('accepted',true)).toBe(true);expect(offerDealAllowed('accepted',false)).toBe(false);expect(offerDealAllowed('pending',true)).toBe(false);expect(offerDealAllowed('rejected',true)).toBe(false);
  });
  it('bounds message pages independently of total history',()=>{expect(MESSAGE_PAGE_SIZE).toBe(40);});
});
