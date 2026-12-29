import { useLocale } from '../i18n/LocaleProvider'
import type { SummaryTree } from '../lessons/types'

/** A summary tree, all shown at once: each branch's cases, edged in their rule's color and named in words. */
export function SummaryTreeView({ tree }: { tree: SummaryTree }) {
  const { t } = useLocale()
  return (
    <div className="summary-tree">
      <h3>{t(tree.title)}</h3>
      {tree.branches.map((branch, i) => (
        <div key={i} className="summary-branch">
          <h4>{t(branch.heading)}</h4>
          <div className="summary-cases">
            {branch.groups.map((group, j) => (
              <div key={j} className="summary-group">
                {group.heading && <h5>{t(group.heading)}</h5>}
                <ul>
                  {group.leaves.map((leaf, k) => (
                    <li key={k} style={{ borderInlineStartColor: `var(--tj-${leaf.color})` }}>
                      <span>
                        <strong>{t(leaf.name)}</strong>
                        {leaf.note && <small>{t(leaf.note)}</small>}
                      </span>
                      <span className="summary-counts">{t(leaf.counts)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
