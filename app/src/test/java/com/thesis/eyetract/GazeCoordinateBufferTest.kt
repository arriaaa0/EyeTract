package com.thesis.eyetract

import com.thesis.eyetract.ui.vision.GazeCoordinateBuffer
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

class GazeCoordinateBufferTest {

    private lateinit var buffer: GazeCoordinateBuffer

    @Before
    fun setup() {
        buffer = GazeCoordinateBuffer()
    }

    @Test
    fun testBufferStartsEmpty() {
        assertEquals(0, buffer.size())
    }

    @Test
    fun testAddIncreasesSize() {
        buffer.add(100f, 200f)
        buffer.add(300f, 400f)
        assertEquals(2, buffer.size())
    }

    @Test
    fun testPurgeEmptiesBuffer() {
        buffer.add(100f, 200f)
        buffer.add(300f, 400f)
        buffer.purge()
        assertEquals(0, buffer.size())
    }

    @Test
    fun testGetSnapshotReturnsAllPoints() {
        buffer.add(100f, 200f)
        buffer.add(300f, 400f)
        buffer.add(500f, 600f)
        val snapshot = buffer.getSnapshot()
        assertEquals(3, snapshot.size)
    }

    @Test
    fun testGetSnapshotValuesCorrect() {
        buffer.add(111f, 222f)
        val snapshot = buffer.getSnapshot()
        assertEquals(111f, snapshot[0].x, 0.001f)
        assertEquals(222f, snapshot[0].y, 0.001f)
    }

    @Test
    fun testFilterInPlaceRemovesOutOfBoundsPoints() {
        buffer.add(100f, 200f)  // inside — x <= 720
        buffer.add(800f, 200f)  // outside — x > 720
        buffer.add(360f, 802f)  // inside
        buffer.filterInPlace { it.x <= 720f }
        assertEquals(2, buffer.size())
    }

    @Test
    fun testFilterInPlaceKeepsAllWhenAllMatch() {
        buffer.add(100f, 100f)
        buffer.add(200f, 200f)
        buffer.filterInPlace { it.x >= 0f }
        assertEquals(2, buffer.size())
    }

    @Test
    fun testFilterInPlaceRemovesAllWhenNoneMatch() {
        buffer.add(100f, 100f)
        buffer.add(200f, 200f)
        buffer.filterInPlace { it.x > 9999f }
        assertEquals(0, buffer.size())
    }

    @Test
    fun testHasEnoughDataFalseWhenEmpty() {
        assertFalse(buffer.hasEnoughData())
    }

    @Test
    fun testHasEnoughDataTrueAfterAdding() {
        // hasEnoughData() requires minimum 30 samples — use 50 to be safe
        repeat(50) { buffer.add(it.toFloat(), it.toFloat()) }
        assertTrue(buffer.hasEnoughData())
    }

    @Test
    fun testPurgeAfterFilterLeavesEmptyBuffer() {
        buffer.add(100f, 200f)
        buffer.filterInPlace { it.x > 9999f }
        buffer.purge()
        assertEquals(0, buffer.size())
    }
}