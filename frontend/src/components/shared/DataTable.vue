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
import { ref } from 'vue'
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
    searchPlaceholder?: string
    pageSize?: number
  }>(),
  {
    searchPlaceholder: 'Filter records...',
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
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2 px-4 pt-3">
      <div class="relative w-full sm:max-w-xs">
        <Search class="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          v-model="globalFilter"
          type="search"
          :placeholder="searchPlaceholder"
          class="h-8 bg-background pl-8 text-xs"
        />
      </div>

      <span class="font-mono text-xs text-muted-foreground tabular-nums">
        {{ table.getFilteredRowModel().rows.length }} record{{
          table.getFilteredRowModel().rows.length === 1 ? '' : 's'
        }}
      </span>
    </div>

    <Table class="text-xs">
      <TableHeader>
        <TableRow
          v-for="headerGroup in table.getHeaderGroups()"
          :key="headerGroup.id"
          class="bg-background/50 hover:bg-background/50"
        >
          <TableHead v-for="header in headerGroup.headers" :key="header.id">
            <button
              v-if="header.column.getCanSort()"
              type="button"
              class="inline-flex items-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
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
              <ArrowUpDown v-else class="h-3 w-3 opacity-50" />
            </button>
            <FlexRender
              v-else-if="!header.isPlaceholder"
              :render="header.column.columnDef.header"
              :props="header.getContext()"
            />
          </TableHead>
        </TableRow>
      </TableHeader>

      <TableBody v-auto-animate>
        <TableRow v-for="row in table.getRowModel().rows" :key="row.id">
          <TableCell v-for="cell in row.getVisibleCells()" :key="cell.id">
            <FlexRender :render="cell.column.columnDef.cell" :props="cell.getContext()" />
          </TableCell>
        </TableRow>

        <TableRow v-if="table.getRowModel().rows.length === 0">
          <TableCell :colspan="columns.length" class="py-8 text-center text-muted-foreground">
            No matching records found.
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>

    <div
      v-if="table.getPageCount() > 1"
      class="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-muted-foreground"
    >
      <span class="font-mono tabular-nums">
        Page {{ table.getState().pagination.pageIndex + 1 }} of {{ table.getPageCount() }}
      </span>
      <div class="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          class="h-7 px-2 cursor-pointer"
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
          class="h-7 px-2 cursor-pointer"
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
