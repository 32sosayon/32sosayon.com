// Candidate runtime guard. One instance per active game; never persist attempt tokens.
// commit must be synchronous: true = accepted; false = rejected without storage mutation.
const ARTISTS = new Set(['27guns','lafnn509']);
const COURSES = new Set(['azoteas','tunel','panoramico']);
export function createAttemptGuard32(initialProfile) {
  if (!ARTISTS.has(initialProfile)) throw new TypeError('Invalid artist');
  let profile=initialProfile, active=null, committing=false;
  function unlocked() {
    if (committing) throw new Error('Completion in progress');
  }
  return Object.freeze({
    selectProfile(next) {
      unlocked();
      if (!ARTISTS.has(next)) throw new TypeError('Invalid artist');
      if (next!==profile) {active=null;profile=next;}
    },
    begin(course) {
      unlocked();
      if (!COURSES.has(course)) throw new TypeError('Invalid course');
      active=Object.freeze({profile,course});
      return active;
    },
    cancel() {unlocked(); active=null;},
    finish(token,commit) {
      if (committing || active===null || token!==active) return false;
      if (typeof commit!=='function') throw new TypeError('Invalid commit');
      const prior=active;
      // Consume before invoking any storage callback; synchronous reentry sees no token.
      active=null;
      committing=true;
      try {
        const result=commit(prior);
        if (result===false) active=prior; // Retry only if commit explicitly rejected without mutation.
        else if (result!==true) throw new TypeError('Commit must return a boolean synchronously');
        return result;
      } finally {committing=false;}
    }
  });
}
