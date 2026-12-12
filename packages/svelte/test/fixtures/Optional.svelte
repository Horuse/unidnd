<script lang="ts">
	import { tryGetDnd } from '../../src/lib'

	const dnd = tryGetDnd()
</script>

<output data-testid="optional">{dnd ? 'inside' : 'outside'}</output>
