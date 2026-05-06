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
const userService = protoDescriptor.services.UserService;
const productService = protoDescriptor.services.ProductService;

// In-memory data store
const users: any[] = [
  {
    id: '1',
    name: 'John Doe',
    email: 'john@example.com',
    age: 30,
    created_at: new Date().toISOString()
  },
  {
    id: '2',
    name: 'Jane Smith',
    email: 'jane@example.com',
    age: 25,
    created_at: new Date().toISOString()
  }
];

// UserService implementation
const userServiceImpl = {
  getUser: async (call: any, callback: any) => {
    const { user_id } = call.request;
    log('info', `GetUser request received for user_id: ${user_id}`);
    
    const user = users.find(u => u.id === user_id);
    
    if (user) {
      log('info', `User found: ${user.name}`, user);
      callback(null, { user });
    } else {
      log('warn', `User with ID ${user_id} not found`);
      callback({
        code: grpc.status.NOT_FOUND,
        details: `User with ID ${user_id} not found`
      });
    }
  },

  createUser: async (call: any, callback: any) => {
    const { name, email, age } = call.request;
    log('info', `CreateUser request received for ${name} (${email})`);
    
    const newUser = {
      id: (users.length + 1).toString(),
      name,
      email,
      age,
      created_at: new Date().toISOString()
    };
    
    users.push(newUser);
    log('info', `User created: ${newUser.name} (ID: ${newUser.id})`);
    callback(null, { user: newUser });
  },

  listUsers: async (call: any, callback: any) => {
    const { page = 1, limit = 10 } = call.request;
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedUsers = users.slice(startIndex, endIndex);
    
    log('info', `ListUsers request received: page ${page}, limit ${limit}`);
    callback(null, {
      users: paginatedUsers,
      total: users.length
    });
  },

  getUserWithProducts: async (call: any, callback: any) => {
    const { user_id } = call.request;
    log('info', `GetUserWithProducts request received for user_id: ${user_id}`);
    
    // Find the user
    const user = users.find(u => u.id === user_id);
    
    if (!user) {
      log('warn', `User with ID ${user_id} not found`);
      callback({
        code: grpc.status.NOT_FOUND,
        details: `User with ID ${user_id} not found`
      });
      return;
    }

    log('info', `Calling ProductService to get products for user: ${user.name}`);
    
    try {
      // Create a client to call ProductService
      const productClient = new productService(
        'localhost:50052',
        grpc.credentials.createInsecure()
      );

      // Call ProductService to get all products
      const productResponse = await new Promise<any>((resolve, reject) => {
        productClient.listProducts({ page: 1, limit: 10 }, (err: any, response: any) => {
          if (err) {
            reject(err);
          } else {
            resolve(response);
          }
        });
      });

      log('info', `Received ${productResponse.products?.length || 0} products from ProductService`);
      callback(null, {
        user,
        products: productResponse.products || []
      });
    } catch (error: any) {
      log('error', `Failed to fetch products from ProductService`, error);
      callback({
        code: grpc.status.INTERNAL,
        details: `Failed to fetch products: ${error.message}`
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
  log('info', 'Starting UserService server...');
  
  const server = new grpc.Server();
  server.addService(userService.service, userServiceImpl);
  
  const port = '0.0.0.0:50051';
  server.bindAsync(port, grpc.ServerCredentials.createInsecure(), (err, port) => {
    if (err) {
      log('error', 'Failed to start server', err);
      return;
    }
    log('info', `UserService gRPC server running on ${port}`);
    server.start();
  });
}

// Always start the server when this file is run
startServer();

export { startServer, userServiceImpl };
