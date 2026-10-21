import numpy as np

from core.interface import CrossoverStrategy


class OrderCrossover(CrossoverStrategy):
    """Order crossover (OX1) для перестановок.

    Сечёт два разреза, копирует сегмент из первого родителя, а оставшиеся
    позиции заполняет городами второго родителя в порядке их следования
    (начиная после второго разреза, с обходом конца). Оба потомка —
    валидные перестановки.

    Пакет пар скрещивается векторно: разрезы, маска сегмента и заполнение
    пустых позиций считаются сразу для всех строк.
    """

    def __init__(self, crossover_rate: float):
        self.crossover_rate = crossover_rate

    def clone(self):
        return OrderCrossover(self.crossover_rate)

    def crossover(self, chromosome1, chromosome2):
        child1, child2 = self.crossover_many(
            np.asarray([chromosome1]), np.asarray([chromosome2]))
        return child1[0], child2[0]

    def crossover_many(self, chromosomes1: np.ndarray, chromosomes2: np.ndarray):
        parents1 = np.asarray(chromosomes1)
        parents2 = np.asarray(chromosomes2)
        _, size = parents1.shape

        if size < 2:
            return parents1.copy(), parents2.copy()

        crossed = np.random.random(len(parents1)) < self.crossover_rate
        children1 = parents1.copy()
        children2 = parents2.copy()

        if not crossed.any():
            return children1, children2

        selected1 = parents1[crossed]
        selected2 = parents2[crossed]
        children1[crossed] = self._cross_many(selected1, selected2)
        children2[crossed] = self._cross_many(selected2, selected1)

        return children1, children2

    @staticmethod
    def _cross_many(parents1: np.ndarray, parents2: np.ndarray) -> np.ndarray:
        count, size = parents1.shape
        positions = np.arange(size)
        rows = np.arange(count)[:, None]

        cut1 = np.random.randint(0, size - 1, count)
        cut2 = np.random.randint(cut1 + 1, size, count)
        segment = (positions[None, :] >= cut1[:, None]) & \
                  (positions[None, :] < cut2[:, None])

        children = np.empty_like(parents1)
        children[segment] = parents1[segment]

        # table[row, value] == True, если значение входит в скопированный сегмент
        in_segment = np.zeros((count, size), dtype=bool)
        np.put_along_axis(in_segment, parents1, segment, axis=1)

        # значения второго родителя в порядке обхода после второго разреза
        order = (cut2[:, None] + positions[None, :]) % size
        ordered = np.take_along_axis(parents2, order, axis=1)
        fill = ~in_segment[rows, ordered]
        empty = ~segment[rows, order]

        flat_rows = np.broadcast_to(rows, (count, size))
        children[flat_rows[empty], order[empty]] = ordered[fill]

        return children
