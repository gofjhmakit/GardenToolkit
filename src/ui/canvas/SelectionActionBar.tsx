import { Copy, MoreHorizontal, RotateCw, Sprout, Trash2 } from 'lucide-react';
import { useEditor } from '../../editor/store';
import { kindInfo } from '../../domain/objectKinds';
import { isObjectLocked } from '../../domain/projectFactory';
import { rotateObjects, selectionBounds } from '../../editor/commands';
import { deleteSelection, duplicateSelection } from '../editor/actions';
import { t } from '../../i18n';

/**
 * Touch devices have no keyboard and the long-press menu is easy to miss, so the
 * most common actions for the selection sit in a bar docked along the left ruler.
 * Docked rather than floating next to the selection, so it never lands under the
 * fingers mid-pinch (centre) or mid-pan (bottom), nor over the zoom controls.
 */
export function SelectionActionBar() {
  const doc = useEditor((s) => s.doc);
  const selection = useEditor((s) => s.selection);
  const gesture = useEditor((s) => s.gesture);
  const tool = useEditor((s) => s.tool);
  if (!doc || !selection.length || gesture || tool !== 'select') return null;
  const objs = selection.map((id) => doc.objects[id]).filter(Boolean);
  const b = selectionBounds(doc, selection);
  if (!b || !objs.length) return null;

  const locked = objs.some((o) => isObjectLocked(doc, o));
  const plantable = objs.filter((o) => kindInfo(o.kind).plantable).map((o) => o.id);
  const center = { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };

  return (
    <div className="sel-actions" role="toolbar" aria-label={t('Selection actions')} onPointerDown={(e) => e.stopPropagation()}>
      {!locked && (
        <>
          <button className="icon-btn" aria-label={t('Duplicate')} title={t('Duplicate')} onClick={() => duplicateSelection()}>
            <Copy size={18} />
          </button>
          <button className="icon-btn" aria-label={t('Rotate 90°')} title={t('Rotate 90°')} onClick={() => useEditor.getState().commit('Rotate', (d) => rotateObjects(d, selection, 90, center))}>
            <RotateCw size={18} />
          </button>
          {plantable.length > 0 && (
            <button className="icon-btn" aria-label={t('Add plants')} title={t('Add plants')} onClick={() => window.dispatchEvent(new CustomEvent('gtk:add-plants', { detail: { ids: plantable } }))}>
              <Sprout size={18} />
            </button>
          )}
          <button className="icon-btn" aria-label={t('Delete')} title={t('Delete')} onClick={() => deleteSelection()}>
            <Trash2 size={18} />
          </button>
        </>
      )}
      <button
        className="icon-btn"
        aria-label={t('More actions')}
        title={t('More actions')}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          window.dispatchEvent(new CustomEvent('gtk:context-menu', { detail: { x: r.left, y: r.bottom + 4 } }));
        }}
      >
        <MoreHorizontal size={18} />
      </button>
    </div>
  );
}
