import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import path from 'path';
import { fileURLToPath } from 'url';

// Get current directory for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load the protobuf file
const PROTO_PATH = path.join(__dirname, '..', 'app', 'service.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const protoDescriptor = grpc.loadPackageDefinition(packageDefinition) as any;
const productService = protoDescriptor.services.ProductService;
const userService = protoDescriptor.services.UserService;

// In-memory data store
const products: any[] = [
  {
    id: '1',
    name: 'Laptop',
    description: 'High-performance laptop for developers',
    price: 1299.99,
    created_at: new Date().toISOString()
  },
  {
    id: '2',
    name: 'Mouse',
    description: 'Wireless ergonomic mouse',
    price: 49.99,
    created_at: new Date().toISOString()
  }
];

// ProductService implementation
const productServiceImpl = {
  getProduct: async (call: any, callback: any) => {
    const { product_id } = call.request;
    log('info', `GetProduct request received for product_id: ${product_id}`);
    
    const product = products.find(p => p.id === product_id);
    
    if (product) {
      log('info', `Product found: ${product.name}`, product);
      callback(null, { product });
    } else {
      log('warn', `Product with ID ${product_id} not found`);
      callback({
        code: grpc.status.NOT_FOUND,
        details: `Product with ID ${product_id} not found`
      });
    }
  },

  createProduct: async (call: any, callback: any) => {
    const { name, description, price } = call.request;
    log('info', `CreateProduct request received for: ${name}`);
    
    const newProduct = {
      id: (products.length + 1).toString(),
      name,
      description,
      price,
      created_at: new Date().toISOString()
    };
    
    products.push(newProduct);
    log('info', `Product created: ${newProduct.name} (ID: ${newProduct.id})`);
    callback(null, { product: newProduct });
  },

  listProducts: async (call: any, callback: any) => {
    const { page = 1, limit = 10 } = call.request;
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedProducts = products.slice(startIndex, endIndex);
    
    log('info', `ListProducts request received: page ${page}, limit ${limit}`);
    callback(null, {
      products: paginatedProducts,
      total: products.length
    });
  },

  getProductWithUsers: async (call: any, callback: any) => {
    const { product_id } = call.request;
    log('info', `GetProductWithUsers request received for product_id: ${product_id}`);
    
    // Find the product
    const product = products.find(p => p.id === product_id);
    
    if (!product) {
      log('warn', `Product with ID ${product_id} not found`);
      callback({
        code: grpc.status.NOT_FOUND,
        details: `Product with ID ${product_id} not found`
      });
      return;
    }

    log('info', `Calling UserService to get users for product: ${product.name}`);
    
    try {
      // Create a client to call UserService
      const userClient = new userService(
        'localhost:50051',
        grpc.credentials.createInsecure()
      );

      // Call UserService to get all users
      const userResponse = await new Promise<any>((resolve, reject) => {
        userClient.listUsers({ page: 1, limit: 10 }, (err: any, response: any) => {
          if (err) {
            reject(err);
          } else {
            resolve(response);
          }
        });
      });

      log('info', `Received ${userResponse.users?.length || 0} users from UserService`);
      callback(null, {
        product,
        users: userResponse.users || []
      });
    } catch (error: any) {
      log('error', `Failed to fetch users from UserService`, error);
      callback({
        code: grpc.status.INTERNAL,
        details: `Failed to fetch users: ${error.message}`
      });
    }
  }
};

// Logging utility
function log(level: string, message: string, data?: any) {
  const timestamp = new Date().toISOString();
  const logMessage = `[${timestamp}] [${level.toUpperCase()}] ${message}`;
  if (data) {
    console.log(logMessage, data);
  } else {
    console.log(logMessage);
  }
}

// Start the server
function startServer() {
  log('info', 'Starting ProductService server...');
  
  const server = new grpc.Server();
  server.addService(productService.service, productServiceImpl);
  
  const port = '0.0.0.0:50052';
  server.bindAsync(port, grpc.ServerCredentials.createInsecure(), (err, port) => {
    if (err) {
      log('error', 'Failed to start server', err);
      return;
    }
    log('info', `ProductService gRPC server running on ${port}`);
    server.start();
  });
}

// Always start the server when this file is run
startServer();

export { startServer, productServiceImpl };
