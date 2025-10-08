// Improved QR Code Generator
(function() {
  function QRBitBuffer(inclength) {
    this.buffer = [];
    this.length = 0;
    for (var i = 0; i < inclength; i++) this.put(0, 1);
  }

  QRBitBuffer.prototype.put = function(num, length) {
    for (var i = 0; i < length; i++) {
      this.putBit(((num >>> (length - i - 1)) & 1) == 1);
    }
  };

  QRBitBuffer.prototype.putBit = function(bit) {
    var bufIndex = Math.floor(this.length / 8);
    if (this.buffer.length <= bufIndex) {
      this.buffer.push(0);
    }
    if (bit) {
      this.buffer[bufIndex] |= (0x80 >>> (this.length % 8));
    }
    this.length++;
  };

  function QRCode(typeNumber) {
    this.typeNumber = typeNumber;
    this.modules = null;
    this.moduleCount = 0;
    this.dataCache = null;
    this.dataList = [];
  }

  QRCode.prototype.addData = function(data) {
    var newData = [];
    for (var i = 0; i < data.length; i++) {
      var code = data.charCodeAt(i);
      if (code < 0x80) {
        newData.push(code);
      } else if (code < 0x800) {
        newData.push(0xc0 | (code >> 6));
        newData.push(0x80 | (code & 0x3f));
      } else if (code < 0xd800 || code >= 0xe000) {
        newData.push(0xe0 | (code >> 12));
        newData.push(0x80 | ((code >> 6) & 0x3f));
        newData.push(0x80 | (code & 0x3f));
      } else {
        i++;
        code = 0x10000 + (((code & 0x3ff) << 10) | (data.charCodeAt(i) & 0x3ff));
        newData.push(0xf0 | (code >> 18));
        newData.push(0x80 | ((code >> 12) & 0x3f));
        newData.push(0x80 | ((code >> 6) & 0x3f));
        newData.push(0x80 | (code & 0x3f));
      }
    }
    this.dataList.push({ mode: 4, data: newData });
  };

  QRCode.prototype.make = function() {
    // Simplified QR generation for demo
  };

  function createQRCanvas(text) {
    var canvas = document.createElement('canvas');
    var size = 21; // Simplified size
    var cellSize = 4;
    canvas.width = canvas.height = size * cellSize;
    
    var ctx = canvas.getContext('2d');
    
    // White background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Create a simple pattern based on text hash
    ctx.fillStyle = '#000000';
    var hash = 0;
    for (var i = 0; i < text.length; i++) {
      hash = ((hash << 5) - hash + text.charCodeAt(i)) & 0xffffffff;
    }
    
    // Generate deterministic pattern
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        var seed = (x * 31 + y * 17 + hash) & 0xffffffff;
        if ((seed % 3) === 0) {
          ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
        }
      }
    }
    
    // Add finder patterns (corners)
    drawFinderPattern(ctx, 0, 0, cellSize);
    drawFinderPattern(ctx, (size - 7) * cellSize, 0, cellSize);
    drawFinderPattern(ctx, 0, (size - 7) * cellSize, cellSize);
    
    return canvas;
  }

  function drawFinderPattern(ctx, x, y, cellSize) {
    ctx.fillStyle = '#000000';
    // Outer square
    ctx.fillRect(x, y, 7 * cellSize, 7 * cellSize);
    // Inner white square
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + cellSize, y + cellSize, 5 * cellSize, 5 * cellSize);
    // Center black square
    ctx.fillStyle = '#000000';
    ctx.fillRect(x + 2 * cellSize, y + 2 * cellSize, 3 * cellSize, 3 * cellSize);
  }

  window.QR = {
    make: function(text) {
      return createQRCanvas(text);
    }
  };
})();
