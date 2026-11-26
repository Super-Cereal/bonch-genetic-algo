import numpy as np

from core.interface import MutationStrategy


class TimetableMutation(MutationStrategy):
    """Мутация расписания.

    Ген кодирует пару (слот, аудитория): gene = slot * rooms_count + room.
    Каждый ген с вероятностью mutation_rate меняется одним из способов
    (равновероятно):
      * переносится на другое время (аудитория та же);
      * переносится в другую аудиторию (время то же);
      * меняется и время, и аудитория.
    Новая аудитория выбирается только из допустимых для занятия
    (allowed_rooms[class, room]), что сильно сокращает пространство поиска.
    """

    def __init__(self, mutation_rate: float, slots_count: int, rooms_count: int,
                 allowed_rooms: np.ndarray):
        self.mutation_rate = mutation_rate
        self.slots_count = slots_count
        self.rooms_count = rooms_count

        allowed = np.asarray(allowed_rooms, dtype=bool).copy()
        allowed[~allowed.any(axis=1)] = True  # если подходящих нет — разрешаем все
        self.allowed_rooms = allowed

        # Индексы допустимых аудиторий для каждого занятия, выровненные до общей длины
        self._allowed_count = allowed.sum(axis=1)
        self._allowed_idx = np.zeros((len(allowed), self._allowed_count.max()), dtype=np.intp)
        for class_idx, row in enumerate(allowed):
            rooms = np.flatnonzero(row)
            self._allowed_idx[class_idx, :len(rooms)] = rooms

    def clone(self):
        return TimetableMutation(self.mutation_rate, self.slots_count,
                                 self.rooms_count, self.allowed_rooms)

    def mutate(self, chromosome):
        return self.mutate_many(np.asarray([chromosome]))[0]

    def mutate_many(self, chromosomes: np.ndarray):
        genes = np.atleast_2d(np.asarray(chromosomes)).copy()
        rows, cols = np.nonzero(np.random.random(genes.shape) < self.mutation_rate)
        if len(rows) == 0:
            return genes

        slots = genes[rows, cols] // self.rooms_count
        rooms = genes[rows, cols] % self.rooms_count

        mode = np.random.randint(0, 3, len(rows))  # 0 — время, 1 — аудитория, 2 — оба
        new_slots = np.random.randint(0, self.slots_count, len(rows))
        picks = (np.random.random(len(rows)) * self._allowed_count[cols]).astype(np.intp)
        new_rooms = self._allowed_idx[cols, picks]

        slots = np.where(mode != 1, new_slots, slots)
        rooms = np.where(mode != 0, new_rooms, rooms)
        genes[rows, cols] = slots * self.rooms_count + rooms
        return genes
