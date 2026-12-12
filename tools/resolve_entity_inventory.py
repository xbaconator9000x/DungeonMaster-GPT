#!/usr/bin/env python3
"""Resolve private inventory references without loading or outputting rule prose."""
import argparse
from collections import Counter, defaultdict
from contextlib import closing, ExitStack
import json
from pathlib import Path
import re
import sqlite3
import zipfile

MAX_DB = 128 * 1024 * 1024
CHAPTERS = {
    'monster': {'Monsters A–Z', 'Animals'}, 'spell': {'Spells'},
    'item': {'Equipment', 'Magic Items'}, 'class': {'Classes'},
    'subclass': {'Classes'}, 'species': {'Character Origins'},
    'background': {'Character Origins'}, 'feat': {'Feats'},
    'action': {'Rules Glossary'}, 'condition': {'Rules Glossary'},
}


def database(path, member):
    path = Path(path).resolve(strict=True)
    if path.suffix.lower() == '.zip':
        with zipfile.ZipFile(path) as z:
            infos = [entry for entry in z.infolist() if entry.filename == member]
            if len(infos) != 1 or not 0 < infos[0].file_size <= MAX_DB:
                raise ValueError(f'expected one bounded {member} in ZIP')
            data = z.read(infos[0])
        db = sqlite3.connect(':memory:')
        db.deserialize(data)
    else:
        db = sqlite3.connect(path.as_uri() + '?mode=ro', uri=True)
    db.execute('PRAGMA query_only=ON')
    db.execute('PRAGMA trusted_schema=OFF')
    return db


def norm(value):
    return value.strip().casefold()


def headings(db):
    """Exact normalised headings in category-specific SRD sections, not content."""
    result = defaultdict(set)
    if db is None:
        return result
    meta = dict(db.execute('SELECT key,value FROM metadata'))
    if json.loads(meta.get('source', 'null')) != 'System Reference Document 5.2.1':
        raise ValueError('expected SRD 5.2.1 heading index')
    for chapter, titles in db.execute('SELECT chapter,headings FROM pages'):
        for category, chapters in CHAPTERS.items():
            if chapter not in chapters:
                continue
            for title in titles.splitlines():
                name = title.strip()
                parent = ''
                if category == 'item':
                    name = re.sub(r'\s*\([\d,.]+\s+(?:CP|SP|EP|GP|PP)\)$', '', name)
                if category == 'subclass':
                    parent, sep, name = name.partition(' Subclass: ')
                    if not sep:
                        continue
                if name:
                    result[category, norm(name), norm(parent)].add((chapter, title))
    return result


ITEM_CATEGORIES = {
    'armor', 'gear', 'magic-item', 'potion', 'ring', 'rod', 'scroll',
    'staff', 'wand', 'weapon', 'wondrous-item',
}


def engine_catalogue(root):
    """Lookup keys for the shipped open reference catalogue, not executable rules."""
    result = defaultdict(list)
    if root is None:
        return result
    manifest = json.loads((root / 'manifest.json').read_text(encoding='utf-8'))
    if manifest.get('source') != 'srd-5.2.1':
        raise ValueError('expected the open engine SRD 5.2.1 catalogue')
    seen = set()
    for name in manifest['files']:
        if not re.fullmatch(r'[a-z-]+-[0-9]+\.json', name):
            raise ValueError('invalid engine catalogue filename')
        path = root / name
        if path.is_symlink():
            raise ValueError('engine catalogue cannot use linked files')
        for record in json.loads(path.read_text(encoding='utf-8')):
            record_id = record['id']
            if record.get('source') != 'srd-5.2.1' or record_id in seen:
                raise ValueError('invalid or duplicate engine catalogue ID')
            seen.add(record_id)
            category = record['category']
            if category not in ({'monster', 'spell'} | ITEM_CATEGORIES):
                continue  # Embedded summons and unknown types are never standalone candidates.
            key = ('item' if category in ITEM_CATEGORIES else category, norm(record['name']))
            result[key].append({
                'id': record_id, 'source': 'srd-5.2.1',
                'status': 'same_name_reference_only',
            })
    return result


class Inventory:
    def __init__(self, db, srd=None, *, dm=False, catalogue=None):
        paths = [p for p, in db.execute('SELECT path FROM files')]
        secret_roots = {p.split('/', 1)[0] for p in paths if p.endswith('/adventure.json')}
        self.entities = {}
        self.groups = defaultdict(list)
        self.heading_index_available = srd is not None
        self.engine_catalogue_available = catalogue is not None
        self.dm = dm
        self.srd = headings(srd)
        self.catalogue = engine_catalogue(catalogue)
        locations = defaultdict(list)
        for eid, kind, path, pointer, section in db.execute(
            'SELECT entity_id,kind,file,pointer,section FROM locations ORDER BY id'
        ):
            hidden = path.split('/', 1)[0] in secret_roots
            if not hidden or dm:
                locations[eid].append((kind, path, pointer, section, hidden))
        for eid, category, name, src, parent, name_key, source_key, parent_key in db.execute(
            'SELECT id,category,name,source,parent,name_key,source_key,parent_key FROM entities ORDER BY id'
        ):
            if eid not in locations:
                continue
            group = category, name_key, parent_key
            self.entities[eid] = (category, name, src, parent, source_key, group, locations[eid])
            self.groups[group].append(eid)

    def resolve(self, eid, *, details=False):
        cat, name, source, parent, source_key, group, loc = self.entities[eid]
        direct = [row for row in loc if row[0] == 'structured_record']
        candidates = [other for other in self.groups[group] if self.entities[other][4]]
        target = None
        if len(direct) > 1:
            status = 'duplicate_records'
        elif direct:
            status, target = 'exact_record', eid
        elif source_key:
            status = 'missing_named_record'
        elif len(candidates) > 1:
            status = 'ambiguous_source'
        elif len(candidates) == 1:
            candidate = candidates[0]
            records = [row for row in self.entities[candidate][-1] if row[0] == 'structured_record']
            if len(records) == 1:
                status, target = 'unique_source_candidate', candidate
            else:
                status = 'unspecified_without_record'
        else:
            status = 'unspecified_without_record'
        srd_parent = norm(parent.partition('|')[0]) if cat == 'subclass' else ''
        hints = sorted(self.srd.get((cat, group[1], srd_parent), ()))
        result = {
            'id': eid, 'category': cat, 'name': name, 'source': source or None,
            'parent': parent or None, 'status': status,
            'candidate_sources': sorted({self.entities[i][2] for i in candidates}),
            'target_id': target, 'compatibility': 'not_assessed',
            'mechanics': 'not_assessed',
            'engine_catalogue_candidates': sorted(
                self.catalogue.get((cat, group[1]), ()), key=lambda item: item['id']),
            'srd_heading_hints': [
                {'source': 'srd-5.2.1', 'headings': [chapter, title], 'status': 'heading_only'}
                for chapter, title in hints
            ],
        }
        if details and target is not None:
            result['record_pointers'] = [
                {'file': f, 'pointer': p, 'section': s or None, 'dm_only': hidden}
                for kind, f, p, s, hidden in self.entities[target][-1] if kind == 'structured_record'
            ]
        return result

    def summary(self):
        grouped = defaultdict(Counter)
        for eid, entry in self.entities.items():
            refs = sum(row[0] != 'structured_record' for row in entry[-1])
            if refs:
                result = self.resolve(eid)
                counts = grouped[entry[0]]
                counts['reference_keys'] += 1
                counts['reference_occurrences'] += refs
                counts[result['status']] += 1
                if result['srd_heading_hints']:
                    counts['keys_with_srd_heading_hint'] += 1
                if result['engine_catalogue_candidates']:
                    counts['keys_with_engine_candidate'] += 1
        totals = Counter()
        for counts in grouped.values():
            totals.update(counts)
        return {'totals': dict(totals), 'categories': dict(sorted(grouped.items()))}

    def coverage(self, *, gaps=False):
        """Inventory all visible keys without treating open evidence as a native record."""
        totals = Counter()
        categories = defaultdict(Counter)
        named_sources = defaultdict(lambda: defaultdict(Counter))
        gaps_out = []
        for eid, entry in self.entities.items():
            category, name, source, parent, source_key, _group, loc = entry
            definitions = sum(row[0] == 'structured_record' for row in loc)
            refs = len(loc) - definitions
            result = self.resolve(eid)
            ids = [r['id'] for r in result['engine_catalogue_candidates']]
            hints = result['srd_heading_hints']
            evidence = ('both' if ids and hints else 'catalogue_only' if ids
                        else 'heading_only' if hints else 'no_observed_match')
            counts = Counter({'keys': 1, 'structured_record_occurrences': definitions,
                              'reference_occurrences': refs})
            counts['definition_keys' if definitions else 'reference_only_keys'] += 1
            if refs:
                counts['reference_bearing_keys'] += 1
                status = result['status']
                if status == 'exact_record' and not source_key:
                    status = 'unqualified_record'
                counts['reference_status_' + status] += 1
                counts['open_evidence_' + evidence] += 1
                if status == 'missing_named_record':
                    counts['missing_named_open_evidence_' + evidence] += 1
                if gaps and status != 'exact_record':
                    gaps_out.append({
                        'category': category, 'name': name, 'requested_source': source or None,
                        'parent': parent or None, 'status': status,
                        'reference_occurrences': refs, 'catalogue_candidate_ids': ids,
                        'srd_heading_hints': [h['headings'] for h in hints],
                        'observed_source_codes': result['candidate_sources'],
                    })
            totals.update(counts)
            categories[category].update(counts)
            if source_key:
                named_sources[source_key][category].update(counts)
        report = {
            'schema': 1,
            'scope': 'includes_adventures' if self.dm else 'adventure_content_excluded',
            'units': 'normalized category, name, source and parent keys; not distinct game options',
            'source_codes': 'as recorded; no alias or edition merging',
            'compatibility': 'not_assessed',
            'mechanics': 'not_assessed',
            'open_evidence_inputs': {
                'srd_5_2_1_heading_index': self.heading_index_available,
                'srd_5_2_1_engine_catalogue': self.engine_catalogue_available,
            },
            'totals': dict(totals),
            'categories': dict(sorted(categories.items())),
            'named_source_categories': {
                src: dict(sorted(cats.items())) for src, cats in sorted(named_sources.items())
            },
        }
        if gaps:
            report['reference_review_queue'] = sorted(
                gaps_out, key=lambda row: (
                    row['status'], row['requested_source'] or '', row['category'],
                    -row['reference_occurrences'], norm(row['name']), row['parent'] or '',
                ))
        return report

    def item_audit(self):
        """Cross-check two sources of open evidence without substituting editions."""
        buckets = defaultdict(lambda: {'keys': 0, 'occurrences': 0})
        missing = defaultdict(lambda: {'keys': 0, 'occurrences': 0})
        for eid, entity in self.entities.items():
            if entity[0] != 'item':
                continue
            references = sum(row[0] != 'structured_record' for row in entity[-1])
            if not references:
                continue
            result = self.resolve(eid)
            headings, records = result['srd_heading_hints'], result['engine_catalogue_candidates']
            # Count exact-name matches; even both kinds of evidence are not edition equivalence.
            coverage = ('heading_and_catalogue' if records and headings else
                        'catalogue_only' if records else 'heading_only' if headings else 'neither')
            buckets[coverage]['keys'] += 1
            buckets[coverage]['occurrences'] += references
            if result['status'] == 'missing_named_record':
                missing[coverage]['keys'] += 1
                missing[coverage]['occurrences'] += references
        return {
            'scope': 'reference-bearing item keys, not distinct items',
            'open_evidence': dict(sorted(buckets.items())),
            'missing_named_source_by_open_evidence': dict(sorted(missing.items())),
            'edition_equivalence': 'not_assessed',
            'mechanics': 'not_assessed',
        }

    def lookup(self, category, name, source=None, *, details=False):
        return [self.resolve(eid, details=details) for eid, e in self.entities.items()
                if e[0] == category and e[5][1] == norm(name)
                and (source is None or e[4] == norm(source))]



def coverage_text(report):
    lines = [f"Source coverage ({report['scope']})",
             'Counts are catalogue keys, not distinct game options.',
             'Category                 Keys   Defs   Refs   Exact*   Named gap   Review†']
    data = [*report['categories'].items(), ('TOTAL', report['totals'])]
    for cat, row in data:
        exact = row.get('reference_status_exact_record', 0)
        missing = row.get('reference_status_missing_named_record', 0)
        refs = row.get('reference_bearing_keys', 0)
        lines.append(f"{cat:23} {row['keys']:>5} {row.get('definition_keys', 0):>6} "
                     f"{refs:>6} {exact:>8} {missing:>11} {refs-exact-missing:>8}")
    inputs = report['open_evidence_inputs']
    evidence = ', '.join(f"{key.removeprefix('srd_5_2_1_').replace('_', ' ')}: "
                         f"{'checked' if checked else 'not checked'}"
                         for key, checked in inputs.items())
    lines.extend([
        '* Single structured record at exactly the requested source.',
        '† Unqualified/ambiguous/duplicate records, candidates or unspecified-source gaps.',
        'Defs includes records that are not cited; Refs counts keys, not mentions.',
        f'Open SRD evidence ({evidence}): '
        + ', '.join(f"{label} {report['totals'].get('open_evidence_' + key, 0)}"
                    for key, label in [('both', 'both'), ('catalogue_only', 'catalogue only'),
                                       ('heading_only', 'heading only'),
                                       ('no_observed_match', 'no observed match')]) + '.',
        'Open evidence does not supply a requested edition, compatibility, or playable mechanics.',
    ])
    return '\n'.join(lines)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('inventory', type=Path, help='inventory.sqlite3 or Entity Inventory ZIP')
    p.add_argument('--srd', type=Path, help='optional srd.sqlite3 or SRD Index ZIP')
    p.add_argument('--no-engine-catalogue', action='store_true',
                   help='skip matching against this repository’s open SRD catalogue')
    p.add_argument('--dm', action='store_true', help='private use: include adventure records')
    mode = p.add_mutually_exclusive_group()
    mode.add_argument('--lookup', nargs=2, metavar=('TYPE', 'NAME'))
    mode.add_argument('--item-audit', action='store_true', help='count independent sources of open item evidence')
    mode.add_argument('--coverage', action='store_true', help='audit definitions and references across all categories')
    p.add_argument('--source', help='optional explicit source code for lookup')
    p.add_argument('--text', action='store_true', help='compact coverage table instead of JSON')
    p.add_argument('--gaps', action='store_true', help='add a private name-level review queue in coverage JSON')
    args = p.parse_args()
    if args.item_audit and not args.srd:
        p.error('--item-audit requires --srd to check official headings')
    if (args.text or args.gaps) and not args.coverage:
        p.error('--text and --gaps require --coverage')
    if args.text and args.gaps:
        p.error('--gaps is available only in JSON')
    if args.source and not args.lookup:
        p.error('--source requires --lookup')
    with ExitStack() as stack:
        db = stack.enter_context(closing(database(args.inventory, 'inventory.sqlite3')))
        srd = stack.enter_context(closing(database(args.srd, 'srd.sqlite3'))) if args.srd else None
        catalogue = None if args.no_engine_catalogue else Path(__file__).resolve().parents[1] / 'data' / 'srd'
        resolver = Inventory(db, srd, dm=args.dm, catalogue=catalogue)
        value = (
            resolver.lookup(*args.lookup, args.source, details=args.dm)
            if args.lookup else resolver.item_audit() if args.item_audit
            else resolver.coverage(gaps=args.gaps) if args.coverage else resolver.summary()
        )
    print(coverage_text(value) if args.text else json.dumps(value, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
