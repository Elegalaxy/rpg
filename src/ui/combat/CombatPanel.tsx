import type { CombatState } from '../../sim/types.ts'
import { baseEnemyId } from '../../content/twists.ts'

import { ActorCard } from './ActorCard.tsx'
import { imbueFor } from './imbueMeter.ts'
import { raceMeterFor } from './raceMeter.ts'
import './combat.css'

export function CombatPanel({ combat, queueError = null }: { combat: CombatState; queueError?: string | null }) {
  const { hero } = combat
  return (
    <section className="combat-panel" aria-label="Combat">
      <ActorCard
        actor={hero}
        spriteId={hero.classId}
        timeMs={combat.timeMs}
        log={combat.log}
        equippedSkillIds={hero.equippedSkillIds}
        classResource={{
          id: hero.classResourceId,
          current: hero.classResource,
          max: hero.classResourceMax,
        }}
        raceMeter={raceMeterFor(hero) ?? undefined}
                imbue={imbueFor(hero) ?? undefined}
        manualQueue={{ state: combat, queueError }}
      />
      {combat.enemies.map((enemy) => (
        <ActorCard key={enemy.id} actor={enemy} spriteId={baseEnemyId(enemy.defId)} timeMs={combat.timeMs} log={combat.log} />
      ))}
    </section>
  )
}
