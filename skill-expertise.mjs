// Reviewed level-one Rogue skill choices, not imported/DM-authored claims.
// Do not apply Expertise to generic ability checks without a named skill.
export function reviewedRogueExpertise(actor) {
 const p=actor?.characterPlan,choices=p?.choices?.class?.expertise;
 return actor?.class==='rogue'&&actor.level===1&&!actor.importSource&&
  actor.classes?.length===1&&actor.classes[0].name==='rogue'&&actor.classes[0].level===1&&
  ['srd-level-one','private-playtest-level-one'].includes(p?.profile)&&Array.isArray(p.features)&&p.features.includes('expertise')&&
  Array.isArray(choices)&&choices.length===2&&new Set(choices).size===2&&
  Array.isArray(actor.skills)&&choices.every(x=>typeof x==='string'&&actor.skills.includes(x))?choices:[];
}
export function skillProficiency(actor,skill) {
 return actor.skills?.includes(skill)?actor.proficiency*(reviewedRogueExpertise(actor).includes(skill)?2:1):0;
}
export function expertiseManualFeatures(actor,features) {
 return reviewedRogueExpertise(actor).length&&Array.isArray(features)?features.filter(x=>x!=='expertise effect'):features;
}
export function expertiseCheckAffected(actor,command) {
 const skill=command.type==='hide'?'stealth':command.type==='firstAid'?'medicine':
  ['guidedSkillCheck','influence'].includes(command.type)?command.skill:null;
 return !!skill&&reviewedRogueExpertise(actor).includes(skill);
}
