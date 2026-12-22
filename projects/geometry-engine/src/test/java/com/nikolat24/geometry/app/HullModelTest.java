package com.nikolat24.geometry.app;

import static org.junit.jupiter.api.Assertions.*;

import com.nikolat24.geometry.model.Point2D;
import java.awt.Point;
import java.util.List;
import org.junit.jupiter.api.Test;

class HullModelTest {
  private final HullModel model = new HullModel();

  @Test
  void interiorEdgeAndDuplicatePointsPreserveTheBoundary() {
    var original = model.boundary();
    assertEquals(6, original.size());
    assertEquals(HullModel.Change.ADDED, model.add(new Point2D(5, 5)));
    assertEquals(HullModel.Change.ADDED, model.add(new Point2D(3, 1.5)));
    assertEquals(HullModel.Change.DUPLICATE, model.add(new Point2D(3, 1.5)));
    assertEquals(10, model.points().size());
    assertEquals(original, model.boundary());
    assertEquals(45, model.area());
  }

  @Test
  void anOutsidePointCanReplaceAVertexWithoutIncreasingTheVertexCount() {
    var original = model.boundary();
    model.add(new Point2D(9, 9));
    assertEquals(52.5, model.area());
    assertEquals(6, model.boundary().size());
    assertFalse(model.boundary().contains(new Point2D(8, 7)));
    model.removeLast();
    assertEquals(original, model.boundary());
    assertEquals(45, model.area());
  }

  @Test
  void clearingAndResettingHaveDistinctResults() {
    var original = model.points();
    model.clear();
    model.removeLast();
    model.clear();
    assertTrue(model.boundary().isEmpty());
    assertTrue(model.polygon().isEmpty());
    assertEquals(0, model.area());
    model.add(new Point2D(0, 0));
    assertEquals(1, model.boundary().size());
    model.add(new Point2D(0.5, 0.5));
    model.add(new Point2D(1, 1));
    assertEquals(2, model.boundary().size());
    assertEquals(0, model.area());
    model.add(new Point2D(0, 1));
    assertEquals(0.5, model.area());
    model.reset();
    assertEquals(original, model.points());
    assertEquals(45, model.area());
  }

  @Test
  void decimalGridKeepsTheSmallestTriangle() {
    model.clear();
    for (Point2D p : List.of(new Point2D(9.9, 10), new Point2D(10, 9.9), new Point2D(10, 10))) {
      model.add(p);
    }
    assertEquals(0.005, model.area());
  }

  @Test
  void theLimitDoesNotBlockRemovalOrReset() {
    model.clear();
    for (int i = 0; i < 100; i++)
      assertEquals(HullModel.Change.ADDED, model.add(new Point2D(i / 10.0, 0)));
    var original = model.points();
    assertEquals(HullModel.Change.DUPLICATE, model.add(new Point2D(0, 0)));
    assertEquals(HullModel.Change.FULL, model.add(new Point2D(0, 10)));
    assertEquals(original, model.points());
    model.removeLast();
    assertEquals(HullModel.Change.ADDED, model.add(new Point2D(0, 10)));
    assertEquals(49, model.area());
    model.reset();
    assertEquals(8, model.points().size());
  }

  @Test
  void keyboardCoordinatesRejectOffGridOrMalformedValuesBeforeRounding() {
    assertEquals(0.1, HullModel.coordinate(" .1 "));
    assertEquals(1.5, HullModel.coordinate("1,50"));
    assertEquals(10, HullModel.coordinate("10.0"));
    for (String invalid :
        List.of("", ".", "-0.1", "10.1", "NaN", "1e309", "4.01", "9.00000000000000001", "1,0.1")) {
      assertThrows(IllegalArgumentException.class, () -> HullModel.coordinate(invalid), invalid);
    }
    assertThrows(IllegalArgumentException.class, () -> model.add(new Point2D(0, 11)));
    assertThrows(IllegalArgumentException.class, () -> model.add(new Point2D(-1, 4)));
    assertThrows(IllegalArgumentException.class, () -> model.add(new Point2D(4.01, 5)));
    assertEquals(8, model.points().size());
  }

  @Test
  void everyGridPositionRoundTripsAtMultipleZoomLevels() {
    for (int step : List.of(25, 43, 78)) {
      var grid = new HullCanvas.Grid(34, step * 10 + 20, step);
      for (int x = 0; x <= 100; x++)
        for (int y = 0; y <= 100; y++) {
          Point pixel = new Point(grid.x(x / 10.0), grid.y(y / 10.0));
          assertEquals(new Point2D(x / 10.0, y / 10.0), grid.position(pixel));
        }
      assertNull(grid.position(new Point(grid.left() - 1, grid.bottom())));
      assertNull(grid.position(new Point(grid.x(10) + 1, grid.y(5))));
      assertNull(grid.position(new Point(grid.x(1), grid.y(10) - 1)));
      assertNull(grid.position(new Point(grid.x(1), grid.bottom() + 1)));
    }
  }
}
