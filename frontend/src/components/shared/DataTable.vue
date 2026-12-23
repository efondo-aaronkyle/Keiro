<script setup lang="ts" generic="TData">
import {
  FlexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useVueTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/vue-table'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const props = withDefaults(
  defineProps<{
    columns: ColumnDef<TData, unknown>[]
    data: TData[]
    getRowId?: (row: TData, index: number) => string
    exitingRowId?: string | null
    searchPlaceholder?: string
    itemLabel?: string
    pageSize?: number
  }>(),
  {
    getRowId: undefined,
    exitingRowId: null,
    searchPlaceholder: 'Filter records...',
    itemLabel: 'record',
    pageSize: 10,
  },
)

const sorting = ref<SortingState>([])
const globalFilter = ref<string>('')

const table = useVueTable({
  get data() {
    return props.data
  },
  get columns() {
    return props.columns
  },
  getRowId: props.getRowId,
  autoResetPageIndex: false,
  state: {
    get sorting() {
      return sorting.value
    },
    get globalFilter() {
      return globalFilter.value
    },
  },
  initialState: {
    pagination: {
      pageSize: props.pageSize,
    },
  },
  onSortingChange: (updater) => {
    sorting.value = typeof updater === 'function' ? updater(sorting.value) : updater
  },
  onGlobalFilterChange: (updater) => {
    globalFilter.value = typeof updater === 'function' ? updater(globalFilter.value) : updater
  },
  getCoreRowModel: getCoreRowModel(),
  getSortedRowModel: getSortedRowModel(),
  getFilteredRowModel: getFilteredRowModel(),
  getPaginationRowModel: getPaginationRowModel(),
})

const totalFiltered = computed<number>(() => table.getFilteredRowModel().rows.length)

const rangeSummary = computed<string>(() => {
  if (totalFiltered.value === 0) {
    return `0 ${props.itemLabel}s`
  }
  const { pageIndex, pageSize } = table.getState().pagination
  const start = pageIndex * pageSize + 1
  const end = Math.min(totalFiltered.value, (pageIndex + 1) * pageSize)
  const plural = totalFiltered.value === 1 ? props.itemLabel : `${props.itemLabel}s`
  return `Showing ${start}–${end} of ${totalFiltered.value} ${plural}`
})
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2.5 px-4 pt-3.5">
      <div class="flex flex-wrap items-center gap-2 flex-1 min-w-0">
        <div class="relative w-full sm:max-w-xs">
          <Search class="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            v-model="globalFilter"
            type="search"
            :placeholder="searchPlaceholder"
            class="h-8 bg-background pl-8 text-xs"
          />
        </div>
        <slot name="filters" />
      </div>

      <span class="font-mono text-xs text-muted-foreground tabular-nums shrink-0">
        {{ totalFiltered }} {{ totalFiltered === 1 ? itemLabel : `${itemLabel}s` }}
      </span>
    </div>

    <Table class="text-xs">
      <TableHeader>
        <TableRow
          v-for="headerGroup in table.getHeaderGroups()"
          :key="headerGroup.id"
          class="bg-background/50 hover:bg-background/50"
        >
          <TableHead
            v-for="header in headerGroup.headers"
            :key="header.id"
            class="text-center font-medium text-muted-foreground"
          >
            <button
              v-if="header.column.getCanSort()"
              type="button"
              class="inline-flex items-center justify-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
              @click="header.column.getToggleSortingHandler()?.($event)"
            >
              <FlexRender
                :render="header.column.columnDef.header"
                :props="header.getContext()"
              />
              <ArrowUp
                v-if="header.column.getIsSorted() === 'asc'"
                class="h-3 w-3 text-foreground"
              />
              <ArrowDown
                v-else-if="header.column.getIsSorted() === 'desc'"
                class="h-3 w-3 text-foreground"
              />
              <ArrowUpDown v-else class="h-3 w-3 opacity-45" />
            </button>
            <FlexRender
              v-else-if="!header.isPlaceholder"
              :render="header.column.columnDef.header"
              :props="header.getContext()"
            />
          </TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        <TableRow
          v-for="row in table.getRowModel().rows"
          :key="row.id"
          class="transition-all duration-200 ease-out"
          :class="
            exitingRowId === row.id
              ? 'opacity-0 -translate-x-2 bg-destructive/10 pointer-events-none'
              : 'opacity-100 translate-x-0'
          "
        >
          <TableCell v-for="cell in row.getVisibleCells()" :key="cell.id" class="text-center">
            <FlexRender :render="cell.column.columnDef.cell" :props="cell.getContext()" />
          </TableCell>
        </TableRow>

        <TableRow v-if="table.getRowModel().rows.length === 0">
          <TableCell :colspan="columns.length" class="py-8 text-center text-muted-foreground">
            No matching {{ itemLabel }}s found.
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>

    <div
      v-if="table.getPageCount() > 1"
      class="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2.5 text-xs text-muted-foreground"
    >
      <span class="font-mono tabular-nums">
        {{ rangeSummary }} · Page {{ table.getState().pagination.pageIndex + 1 }} of {{ table.getPageCount() }}
      </span>
      <div class="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="h-7 px-2.5 cursor-pointer"
          :disabled="!table.getCanPreviousPage()"
          @click="table.previousPage()"
        >
          <ChevronLeft class="h-3.5 w-3.5" />
          Prev
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="h-7 px-2.5 cursor-pointer"
          :disabled="!table.getCanNextPage()"
          @click="table.nextPage()"
        >
          Next
          <ChevronRight class="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  </div>
</template>
