// A worked example, so the first screen has something real on it.
// Exam dates are placed relative to today; everything else is hand-written.

function dateIn(days, todayISO) {
  const base = Date.parse(`${todayISO}T00:00:00Z`) + days * 86400000;
  return new Date(base).toISOString().slice(0, 10);
}

function topic(id, name, weight, confidence, hoursToMaster, keywords = []) {
  return { id, name, weight, confidence, hoursToMaster, keywords };
}

export function sampleState(todayISO) {
  return {
    version: 1,
    term: { name: 'Semester 5' },
    settings: { weekdayHours: 3, weekendHours: 5, halfLifeDays: 12, maxBlocksPerDay: 4, maxHoursPerTopicPerDay: 2, unit: 0.5 },
    courses: [
      {
        id: 'dbms',
        code: 'CS-302',
        name: 'Database Systems',
        credits: 4,
        examDate: dateIn(12, todayISO),
        topics: [
          topic('dbms-norm', 'Normalisation and functional dependencies', 14, 3, 5, ['normal form', '3nf', 'bcnf', 'functional dependency', 'decomposition']),
          topic('dbms-txn', 'Transactions and concurrency control', 18, 1, 8, ['transaction', 'acid', 'serialisability', '2pl', 'timestamp', 'isolation']),
          topic('dbms-index', 'Indexing and B+ trees', 14, 2, 6, ['index', 'b+ tree', 'b tree', 'hash index', 'dense', 'sparse']),
          topic('dbms-sql', 'SQL and relational algebra', 16, 4, 4, ['sql', 'select', 'join', 'relational algebra', 'projection']),
          topic('dbms-er', 'ER modelling and schema design', 10, 3, 3, ['er diagram', 'entity', 'relationship', 'cardinality']),
          topic('dbms-storage', 'Storage and file organisation', 12, 2, 4, ['storage', 'heap', 'file organisation', 'raid']),
          topic('dbms-query', 'Query processing and optimisation', 16, 0, 8, ['query plan', 'optimiser', 'cost', 'join order', 'heuristic']),
        ],
      },
      {
        id: 'os',
        code: 'CS-304',
        name: 'Operating Systems',
        credits: 4,
        examDate: dateIn(15, todayISO),
        topics: [
          topic('os-sched', 'CPU scheduling', 12, 3, 4, ['scheduling', 'fcfs', 'sjf', 'round robin', 'priority']),
          topic('os-sync', 'Synchronisation and semaphores', 18, 1, 8, ['semaphore', 'mutex', 'monitor', 'critical section', 'race']),
          topic('os-deadlock', 'Deadlocks', 12, 2, 4, ['deadlock', 'banker', 'safe state', 'starvation']),
          topic('os-memory', 'Memory management and paging', 18, 2, 7, ['paging', 'segmentation', 'page table', 'fragmentation', 'tlb']),
          topic('os-vm', 'Virtual memory and page replacement', 16, 0, 8, ['virtual memory', 'page fault', 'lru', 'thrashing', 'working set']),
          topic('os-fs', 'File systems', 12, 3, 4, ['inode', 'file system', 'directory', 'allocation', 'journal']),
          topic('os-io', 'I/O and disk scheduling', 12, 3, 3, ['disk scheduling', 'seek', 'scsi', 'interrupt', 'dma']),
        ],
      },
      {
        id: 'dm',
        code: 'MA-301',
        name: 'Discrete Mathematics',
        credits: 3,
        examDate: dateIn(9, todayISO),
        topics: [
          topic('dm-graph', 'Graph theory', 20, 2, 7, ['graph', 'euler', 'hamilton', 'spanning tree', 'colouring', 'isomorphism']),
          topic('dm-count', 'Combinatorics and counting', 18, 1, 6, ['permutation', 'combination', 'pigeonhole', 'inclusion', 'recurrence']),
          topic('dm-logic', 'Propositional and predicate logic', 16, 3, 4, ['proposition', 'truth table', 'quantifier', 'tautology', 'inference']),
          topic('dm-rel', 'Relations and functions', 16, 2, 5, ['relation', 'equivalence', 'partial order', 'function', 'bijection']),
          topic('dm-num', 'Number theory and modular arithmetic', 14, 1, 5, ['modular', 'gcd', 'fermat', 'euler theorem', 'congruence']),
          topic('dm-set', 'Set theory and lattices', 16, 3, 4, ['set', 'lattice', 'boolean algebra', 'poset']),
        ],
      },
      {
        id: 'dc',
        code: 'EC-303',
        name: 'Digital Circuits',
        credits: 3,
        examDate: dateIn(18, todayISO),
        topics: [
          topic('dc-seq', 'Sequential logic and state machines', 18, 1, 7, ['state machine', 'fsm', 'sequence detector', 'state diagram']),
          topic('dc-comb', 'Combinational logic and K-maps', 16, 3, 4, ['k-map', 'karnaugh', 'minimise', 'multiplexer', 'decoder']),
          topic('dc-ff', 'Flip-flops and latches', 14, 2, 4, ['flip flop', 'latch', 'jk', 'sr', 'd flip']),
          topic('dc-num', 'Number systems and codes', 12, 4, 2, ['binary', 'bcd', 'gray code', 'hexadecimal', 'two complement']),
          topic('dc-count', 'Counters and registers', 14, 2, 4, ['counter', 'register', 'shift register', 'ripple']),
          topic('dc-mem', 'Memory and programmable logic', 12, 0, 5, ['rom', 'ram', 'pla', 'pal', 'memory']),
          topic('dc-fam', 'Logic families and timing', 14, 2, 4, ['ttl', 'cmos', 'propagation delay', 'fan out', 'noise margin']),
        ],
      },
    ],
  };
}

/** A smaller second example, for an empty-handed start. */
export function emptyState(todayISO) {
  return {
    version: 1,
    term: { name: 'My term' },
    settings: { weekdayHours: 3, weekendHours: 5, halfLifeDays: 12, maxBlocksPerDay: 4, maxHoursPerTopicPerDay: 2, unit: 0.5 },
    courses: [
      {
        id: 'course-1',
        code: 'CS-101',
        name: 'First course',
        credits: 3,
        examDate: dateIn(14, todayISO),
        topics: [topic('topic-1', 'First topic', 100, 2, 5, [])],
      },
    ],
  };
}
